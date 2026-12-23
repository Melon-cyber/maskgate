import { describe, expect, it } from "vitest";

import { scanner } from "@/modules/scanner";
import { ScanReportSchema } from "@/shared/contracts/scan";
import { PRESETS } from "@/shared/presets";

import { registryFetch } from "./helpers";

const SECRETS = {
  jwt: ["eyJhbGciOiJIUzI1NiJ9", "eyJyb2xlIjoic2VydmljZV9yb2xlIn0", "c2lnbmF0dXJl"].join("."),
  aws: ["AKIA", "Z7Q4M2X9R5T1W8KD"].join(""),
  stripe: ["sk_live_", "4eC39HqLyjWDarjtT1zdp7dc"].join(""),
  google: ["AIza", "SyD-0123456789abcdefghijklmnopqrstu"].join(""),
};

const scan = (files: Parameters<typeof scanner.scan>[0], fetch = registryFetch()) =>
  scanner.scan(files, { fetch }).then((report) => ScanReportSchema.parse(report));

describe("AC-1: secrets are masked before anything leaves the scanner", () => {
  it("masks every kind of key and reports it as CRITICAL", async () => {
    const files = [
      { path: ".env", content: `SUPABASE_SERVICE_ROLE_KEY="${SECRETS.jwt}"\n` },
      { path: "src/aws.ts", content: `export const key = "${SECRETS.aws}";\n` },
      { path: "src/pay.ts", content: `const stripe = new Stripe("${SECRETS.stripe}");\n` },
      { path: "src/maps.ts", content: `const url = "https://x.test/?key=${SECRETS.google}";\n` },
    ];
    const report = await scan(files);
    const secrets = report.findings.filter((f) => f.rule === "HARDCODED_SECRET");
    expect(secrets.map((f) => [f.file, f.severity])).toEqual(
      expect.arrayContaining(files.map((f) => [f.path, "CRITICAL"])),
    );
    const everything = JSON.stringify(report);
    for (const value of Object.values(SECRETS)) expect(everything).not.toContain(value);
    expect(report.maskedFiles[0]?.content).toContain("[REDACTED_SECRET_1]");
  });

  it("gives one secret the same label in every file", async () => {
    const report = await scan([
      { path: "a.ts", content: `const k = "${SECRETS.stripe}";` },
      { path: "b.ts", content: `const again = "${SECRETS.stripe}";` },
    ]);
    expect(report.redactions.map((r) => r.placeholder)).toEqual([
      "[REDACTED_SECRET_1]",
      "[REDACTED_SECRET_1]",
    ]);
  });

  it("ignores placeholders and environment lookups", async () => {
    const report = await scan([
      {
        path: "a.ts",
        content: `const apiKey = process.env.API_KEY;\nconst token = "your-token-here-please";\n`,
      },
    ]);
    expect(report.redactions).toEqual([]);
  });
});

describe("AC-2: package checks against live registries", () => {
  const manifests = [
    {
      path: "package.json",
      content: JSON.stringify({ dependencies: { zod: "^4", "next-vibe-auth-shield-999": "^1" } }),
    },
    { path: "requirements.txt", content: "fastapi==0.115\npy-ai-magic-guard-999\n" },
  ];

  it("marks real packages VERIFIED and invented ones CRITICAL", async () => {
    const report = await scan(manifests);
    expect(report.packages.map((p) => [p.name, p.status, p.httpStatus])).toEqual([
      ["zod", "VERIFIED", 200],
      ["next-vibe-auth-shield-999", "SLOPSQUATTING_RISK", 404],
      ["fastapi", "VERIFIED", 200],
      ["py-ai-magic-guard-999", "SLOPSQUATTING_RISK", 404],
    ]);
    expect(report.packages[1]?.registryUrl).toBe(
      "https://registry.npmjs.org/next-vibe-auth-shield-999",
    );
    expect(report.packages[3]?.registryUrl).toBe(
      "https://pypi.org/pypi/py-ai-magic-guard-999/json",
    );
    expect(report.scorecard.verdict).toBe("BLOCK");
  });

  it("never raises a false CRITICAL when a registry is unreachable", async () => {
    const report = await scan(
      manifests,
      registryFetch({ offline: ["registry.npmjs.org", "pypi.org"] }),
    );
    expect(
      report.packages.every((p) => p.status === "UNVERIFIED_NETWORK" && p.httpStatus === null),
    ).toBe(true);
    expect(report.findings).toEqual([]);
    expect(report.scorecard.verdict).toBe("SHIP");
    expect(report.scorecard.reasons.join(" ")).toContain("could not be checked");
  });

  it("sends only HEAD requests to fixed registry hosts", async () => {
    const fetch = registryFetch();
    await scan(
      [
        {
          path: "package.json",
          content: JSON.stringify({ dependencies: { "@types/node": "^24", local: "file:../x" } }),
        },
      ],
      fetch,
    );
    expect(fetch.mock.calls.map(([url, init]) => [url, init?.method, init?.redirect])).toEqual([
      ["https://registry.npmjs.org/@types%2Fnode", "HEAD", "error"],
    ]);
  });
});

describe("AC-3: RLS and SQL linter", () => {
  it("finds open policies and tables without RLS with file, line and OWASP", async () => {
    const report = await scan([
      {
        path: "db/001.sql",
        content: [
          "CREATE TABLE IF NOT EXISTS public.notes (id int);",
          "CREATE TABLE invoices (id int);",
          "ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;",
          'CREATE POLICY "all" ON invoices',
          "  FOR SELECT USING (true);",
        ].join("\n"),
      },
    ]);
    expect(report.findings.map((f) => [f.rule, f.line, f.owasp])).toEqual([
      ["RLS_DISABLED", 1, "A01"],
      ["RLS_PERMISSIVE_POLICY", 5, "A01"],
    ]);
  });

  it("flags SQL built from request input but not tagged sql templates", async () => {
    const report = await scan([
      {
        path: "src/lib/invoices.ts",
        content: [
          "const ok = await sql`SELECT * FROM invoices WHERE id = ${id}`;",
          "const bad = await db.query(`SELECT * FROM invoices WHERE id = ${req.params.id}`);",
        ].join("\n"),
      },
    ]);
    expect(report.findings.map((f) => [f.rule, f.severity, f.line, f.owasp])).toEqual([
      ["SQL_INJECTION", "CRITICAL", 2, "A03"],
    ]);
    expect(report.findings[0]?.recommendation).toMatch(/parameters/);
  });

  it("flags a query inside a loop", async () => {
    const report = await scan([
      {
        path: "src/load.ts",
        content: "for (const id of ids) {\n  const row = await db.findOne(id);\n}\n",
      },
    ]);
    expect(report.findings.map((f) => [f.rule, f.line])).toEqual([["N_PLUS_ONE_QUERY", 2]]);
  });
});

describe("presets", () => {
  it.each([
    ["vibe-saas", "BLOCK"],
    ["slopsquatted", "BLOCK"],
    ["clean", "SHIP"],
  ])("%s gives %s", async (id, verdict) => {
    const preset = PRESETS.find((p) => p.id === id);
    expect((await scan(preset?.files ?? [])).scorecard.verdict).toBe(verdict);
  });
});
