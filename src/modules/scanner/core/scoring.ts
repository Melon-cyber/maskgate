/** Находки → упорядоченный список с id и вердикт SHIP/BLOCK. */
import type { Finding, PackageCheck, Redaction, Severity } from "@/shared/contracts/finding";
import type { GateScorecard } from "@/shared/contracts/scan";
import type { SourceFile } from "@/shared/contracts/source";

import type { Dependency } from "./manifests";
import { lineText } from "./text";

export type RawFinding = Omit<Finding, "id" | "evidence">;

const ORDER: readonly Severity[] = ["CRITICAL", "HIGH", "MEDIUM", "LOW"];

export function secretFindings(redactions: readonly Redaction[]): readonly RawFinding[] {
  return redactions.map((r) => ({
    rule: "HARDCODED_SECRET",
    severity: "CRITICAL",
    title: `${r.kind} in source code`,
    file: r.file,
    line: r.line,
    owasp: "A07",
    recommendation: "Move it to an environment variable and rotate it: it is already exposed.",
  }));
}

export function packageFindings(
  deps: readonly Dependency[],
  checks: readonly PackageCheck[],
): readonly RawFinding[] {
  return deps.flatMap((dep, index): RawFinding[] =>
    checks[index]?.status === "SLOPSQUATTING_RISK"
      ? [
          {
            rule: "SLOPSQUATTING_RISK",
            severity: "CRITICAL",
            title: `Package ${dep.name} does not exist on ${dep.ecosystem === "npm" ? "npm" : "PyPI"}`,
            file: dep.manifest,
            line: dep.line,
            owasp: "A06",
            recommendation:
              "Remove it or replace it with a real package. Anyone can register this name and ship code to your next install.",
          },
        ]
      : [],
  );
}

/** Сортировка и id; evidence — строка из МАСКИРОВАННОГО файла. */
export function finalize(
  raw: readonly RawFinding[],
  maskedFiles: readonly SourceFile[],
): readonly Finding[] {
  const content = new Map(maskedFiles.map((f) => [f.path, f.content]));
  return [...raw]
    .sort(
      (a, b) =>
        ORDER.indexOf(a.severity) - ORDER.indexOf(b.severity) ||
        (a.file < b.file ? -1 : a.file > b.file ? 1 : a.line - b.line),
    )
    .map((f, index) => ({
      ...f,
      id: `f${String(index + 1)}`,
      evidence: lineText(content.get(f.file) ?? "", f.line),
    }));
}

const RULE_NAME: Readonly<Record<Finding["rule"], string>> = {
  HARDCODED_SECRET: "hardcoded secret",
  SLOPSQUATTING_RISK: "package that does not exist",
  RLS_DISABLED: "table without row level security",
  RLS_PERMISSIVE_POLICY: "open RLS policy",
  SQL_INJECTION: "SQL injection",
  N_PLUS_ONE_QUERY: "query in a loop",
  MISSING_OWNERSHIP_CHECK: "missing owner check",
};

const plural = (n: number, word: string): string => `${String(n)} ${word}${n === 1 ? "" : "s"}`;

export function score(
  findings: readonly Finding[],
  packages: readonly PackageCheck[],
): GateScorecard {
  const counts = {
    CRITICAL: findings.filter((f) => f.severity === "CRITICAL").length,
    HIGH: findings.filter((f) => f.severity === "HIGH").length,
    MEDIUM: findings.filter((f) => f.severity === "MEDIUM").length,
    LOW: findings.filter((f) => f.severity === "LOW").length,
  };
  const critical = [
    ...new Set(findings.filter((f) => f.severity === "CRITICAL").map((f) => RULE_NAME[f.rule])),
  ];
  const unverified = packages.filter((p) => p.status === "UNVERIFIED_NETWORK").length;
  const reasons = [
    ...(counts.CRITICAL > 0
      ? [`${plural(counts.CRITICAL, "critical finding")}: ${critical.join(", ")}.`]
      : []),
    ...(unverified > 0
      ? [
          `${plural(unverified, "package")} could not be checked because the registry did not answer.`,
        ]
      : []),
  ];
  return { verdict: counts.CRITICAL > 0 ? "BLOCK" : "SHIP", counts, reasons };
}
