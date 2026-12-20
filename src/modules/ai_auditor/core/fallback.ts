/** Детерминированный план атаки без LLM: по находкам сканера и простой эвристике владения. */
import type { AiAudit, AttackPlan } from "@/shared/contracts/ai";
import type { Finding, Rule, Severity } from "@/shared/contracts/finding";
import type { SourceFile } from "@/shared/contracts/source";

const SEVERITY_ORDER: readonly Severity[] = ["CRITICAL", "HIGH", "MEDIUM", "LOW"];

const STEPS: Readonly<Record<Rule, readonly string[]>> = {
  HARDCODED_SECRET: [
    "Take the key from the source, as anyone with access to the repository can.",
    "Call the service that the key belongs to and read data without signing in.",
  ],
  SLOPSQUATTING_RISK: [
    "Register the missing package name in the public registry.",
    "Wait for the next install, which downloads and runs that package.",
  ],
  RLS_DISABLED: [
    "Sign in as tenant B with the public client key.",
    "Select rows from the table and look for rows owned by tenant A.",
  ],
  RLS_PERMISSIVE_POLICY: [
    "Sign in as tenant B with the public client key.",
    "Select rows from the table. The policy lets every row through.",
  ],
  SQL_INJECTION: [
    "Send a quote character in the parameter and look for a database error.",
    "Replace it with a condition that is always true and compare the rows returned.",
  ],
  N_PLUS_ONE_QUERY: [
    "Request the largest page of records the endpoint allows.",
    "Count the database queries made for that one request.",
  ],
  MISSING_OWNERSHIP_CHECK: [
    "Sign in as tenant B.",
    "Request a record that belongs to tenant A by its id.",
    "Check whether the response contains tenant A's data.",
  ],
};

/** Путь URL для файла роута Next.js: src/app/api/x/[id]/route.ts → /api/x/{id}. */
export function routePathOf(file: string): string {
  const rooted = `/${file}`;
  const start = rooted.indexOf("/api/");
  if (start < 0) return "/";
  return rooted
    .slice(start)
    .replace(/\.[cm]?[jt]sx?$/, "")
    .replace(/\/route$/, "")
    .replace(/\[(?:\.\.\.)?([^\]]+)\]/g, "{$1}");
}

/** Роут читает запись по id и нигде не упоминает владельца: кандидат на IDOR, а не доказанный факт. */
export function ownershipSuspect(files: readonly SourceFile[]): SourceFile | undefined {
  return files.find(
    (f) =>
      /(?:^|\/)api\//.test(f.path) &&
      /\bparams\b/.test(f.content) &&
      /\bid\b/i.test(f.content) &&
      !/owner|user_?id|tenant|account_?id|org_?id/i.test(f.content),
  );
}

const planFor = (rule: Rule, file: string, title: string): AttackPlan => ({
  title: title.slice(0, 120),
  targetFile: file,
  request: { method: "GET", path: routePathOf(file).replace(/\s/g, "").slice(0, 200) },
  steps: STEPS[rule],
  expectedVulnerableStatus: 200,
  expectedPatchedStatus: 403,
});

export function fallbackAudit(files: readonly SourceFile[], findings: readonly Finding[]): AiAudit {
  const suspect = ownershipSuspect(files);
  if (suspect !== undefined) {
    return {
      aiMode: "fallback",
      attackPlan: planFor(
        "MISSING_OWNERSHIP_CHECK",
        suspect.path,
        "Read another tenant's record by its id",
      ),
      explanation:
        "This route loads a record by id and never mentions an owner, user or tenant. Compare the record's owner with the signed-in user before returning it. This is a template check, not a proven exploit.",
      patchDiff: null,
    };
  }
  const worst = SEVERITY_ORDER.flatMap((s) => findings.filter((f) => f.severity === s))[0];
  if (worst === undefined) {
    return {
      aiMode: "fallback",
      attackPlan: null,
      explanation: "There is no finding to build an attack plan from.",
      patchDiff: null,
    };
  }
  return {
    aiMode: "fallback",
    attackPlan: planFor(worst.rule, worst.file, `Attack plan: ${worst.title}`),
    explanation: worst.recommendation.padEnd(8, ".").slice(0, 900),
    patchDiff: null,
  };
}
