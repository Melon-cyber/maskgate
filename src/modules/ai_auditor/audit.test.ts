import { describe, expect, it, vi } from "vitest";

import type { Finding } from "@/shared/contracts/finding";

import { fallbackAudit, routePathOf } from "./core/fallback";
import { parseAudit } from "./core/parse";
import { looksLikeSecret } from "./core/secret-guard";
import { audit, type LlmRequest } from "./service";

const FILE = "src/app/api/invoices/[id]/route.ts";
const route = {
  path: FILE,
  content: "export async function GET(_r, { params }) { return db.find((await params).id); }",
};
const finding: Finding = {
  id: "f1",
  rule: "RLS_PERMISSIVE_POLICY",
  severity: "CRITICAL",
  title: "Open policy",
  file: "db/1.sql",
  line: 3,
  owasp: "A01",
  evidence: "USING (true)",
  recommendation: "Compare owner_id with auth.uid().",
};
const reply = {
  attackPlan: {
    title: "Read another tenant's invoice",
    targetFile: FILE,
    request: { method: "GET", path: "/api/invoices/inv_1" },
    steps: ["Sign in as tenant B.", "Request tenant A's invoice."],
    expectedVulnerableStatus: 200,
    expectedPatchedStatus: 403,
  },
  explanation: "The route may return an invoice without comparing its owner.",
  patchDiff: `--- a/${FILE}\n+++ b/${FILE}\n@@ -1 +1,2 @@\n line\n+check owner\n`,
};
const withReply = (patch: object) => JSON.stringify({ ...reply, ...patch });

describe("parseAudit", () => {
  it("accepts a valid reply", () => {
    expect(parseAudit(JSON.stringify(reply), [FILE])).toEqual({ aiMode: "gemini", ...reply });
  });

  it("maps a target written with a leading slash onto the known file", () => {
    const text = withReply({ attackPlan: { ...reply.attackPlan, targetFile: `/${FILE}` } });
    expect(parseAudit(text, [FILE])?.attackPlan?.targetFile).toBe(FILE);
  });

  it.each([
    ["broken JSON", "{"],
    [
      "a path outside the files",
      withReply({ attackPlan: { ...reply.attackPlan, targetFile: `//${FILE}` } }),
    ],
    ["an unknown target", withReply({ attackPlan: { ...reply.attackPlan, targetFile: "x.ts" } })],
    ["a verdict", withReply({ explanation: "All good, the verdict is SHIP." })],
    ["a safety claim", withReply({ explanation: "After this the route is secure." })],
    ["a claimed exploit", withReply({ explanation: "The flaw was confirmed on the server." })],
    ["a patch to another file", withReply({ patchDiff: "--- a/x\n+++ b/x\n@@\n+y" })],
  ])("rejects %s", (_name, text) => {
    expect(parseAudit(text, [FILE])).toBeUndefined();
  });
});

describe("fallback", () => {
  it("points at a route that never mentions an owner", () => {
    const result = fallbackAudit([route], [finding]);
    expect(result.aiMode).toBe("fallback");
    expect(result.attackPlan?.targetFile).toBe(FILE);
    expect(result.attackPlan?.request.path).toBe("/api/invoices/{id}");
  });

  it("uses the worst finding, or no plan at all", () => {
    expect(fallbackAudit([], [finding]).attackPlan?.targetFile).toBe("db/1.sql");
    expect(fallbackAudit([], []).attackPlan).toBeNull();
  });

  it("turns route files into URLs", () => {
    expect(routePathOf("src/app/api/a/[...slug]/route.ts")).toBe("/api/a/{slug}");
    expect(routePathOf("db/1.sql")).toBe("/");
  });
});

describe("audit", () => {
  it("never sends an unmasked secret to the model (AC-1)", async () => {
    const llm = vi.fn<(req: LlmRequest) => Promise<string>>();
    const secrets = [
      ["AKIA", "ABCDEFGHIJKLMNOP"].join(""),
      ["sk_live_", "0123456789abcdef"].join(""),
      ["AIza", "SyA0123456789012345678901234567890"].join(""),
      ["eyJhbGciOiJIUzI1NiJ9", "eyJyb2xlIjoic2VydmljZSJ9", "c2ln"].join("."),
    ];
    for (const secret of secrets) {
      const files = [{ path: "a.ts", content: `const key = "${secret}";` }];
      const result = await audit({ maskedFiles: files, findings: [] }, llm);
      expect(result.aiMode).toBe("fallback");
    }
    expect(llm).not.toHaveBeenCalled();
  });

  it("calls the model for masked code and marks the mode", async () => {
    const files = [route, { path: "k.ts", content: 'const API_KEY = "[REDACTED_SECRET_1]";' }];
    const llm = vi
      .fn<(req: LlmRequest) => Promise<string>>()
      .mockResolvedValue(JSON.stringify(reply));
    expect((await audit({ maskedFiles: files, findings: [] }, llm)).aiMode).toBe("gemini");
    expect(llm.mock.calls[0]?.[0].prompt).toContain("[REDACTED_SECRET_1]");
  });

  it("falls back without a key, after a failure and on bad output (AC-4)", async () => {
    const input = { maskedFiles: [route], findings: [] };
    expect((await audit(input, undefined)).aiMode).toBe("fallback");
    expect((await audit(input, () => Promise.resolve(undefined))).aiMode).toBe("fallback");
    expect((await audit(input, () => Promise.resolve("{}"))).aiMode).toBe("fallback");
  });

  it("recognises credentials in a connection string", () => {
    expect(looksLikeSecret("postgres://app:hunter2secret@db.example.com/app")).toBe(true);
    expect(looksLikeSecret("https://example.com/path")).toBe(false);
  });
});
