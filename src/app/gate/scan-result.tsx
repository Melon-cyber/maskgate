/** Подробности проверки под вердиктом: находки, секреты, пакеты, план атаки. */
import type { ScanResponse } from "@/shared/contracts/api";
import type { PackageCheck, Severity } from "@/shared/contracts/finding";

import { CodeBlock } from "./ui";

const SEVERITY_LOOK: Readonly<Record<Severity, string>> = {
  CRITICAL: "text-stop",
  HIGH: "text-warn",
  MEDIUM: "text-ink",
  LOW: "text-muted",
};

const PACKAGE_TEXT: Readonly<Record<PackageCheck["status"], string>> = {
  VERIFIED: "exists",
  SLOPSQUATTING_RISK: "does not exist, anyone could register it",
  UNVERIFIED_NETWORK: "not checked, the registry did not answer",
};

const plural = (n: number, word: string): string => `${String(n)} ${word}${n === 1 ? "" : "s"}`;

function Findings({ result }: Readonly<{ result: ScanResponse }>) {
  if (result.findings.length === 0) return null;
  return (
    <section>
      <h3 className="mb-3 text-xl font-extrabold">{plural(result.findings.length, "finding")}</h3>
      <ul className="space-y-5">
        {result.findings.map((f) => (
          <li key={f.id} className="min-w-0">
            <p className="font-bold">
              <span className={SEVERITY_LOOK[f.severity]}>{f.severity}</span> {f.title}
            </p>
            <p className="font-mono text-sm wrap-anywhere text-muted">
              {f.file}:{f.line}
              {f.owasp === null ? "" : `, OWASP ${f.owasp}`}
            </p>
            {f.evidence !== "" && (
              <p className="my-1 font-mono text-sm wrap-anywhere">{f.evidence}</p>
            )}
            <p className="max-w-prose">{f.recommendation}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Packages({ packages }: Readonly<{ packages: readonly PackageCheck[] }>) {
  if (packages.length === 0) return null;
  return (
    <section>
      <h3 className="mb-3 text-xl font-extrabold">Packages</h3>
      <ul className="space-y-1">
        {packages.map((p) => (
          <li key={`${p.ecosystem}:${p.manifest}:${p.name}`} className="break-words">
            <a
              href={p.registryUrl}
              target="_blank"
              rel="noreferrer"
              className="font-mono font-bold underline"
            >
              {p.name}
            </a>{" "}
            {PACKAGE_TEXT[p.status]}
            {p.httpStatus === null ? "" : ` (${p.ecosystem} answered ${String(p.httpStatus)})`}
          </li>
        ))}
      </ul>
    </section>
  );
}

function AttackPlanView({ audit }: Readonly<{ audit: ScanResponse["audit"] }>) {
  const { attackPlan, patchDiff } = audit;
  return (
    <section>
      <h3 className="text-xl font-extrabold">How an attacker might use this</h3>
      <p className="mb-3 text-muted">
        {audit.aiMode === "gemini"
          ? "Suggested by Gemini from masked code. It has not been run."
          : "Deterministic Fallback Mode: built from templates, without AI."}
      </p>
      <p className="max-w-prose">{audit.explanation}</p>
      {attackPlan !== null && (
        <>
          <p className="mt-3 font-bold">{attackPlan.title}</p>
          <p className="font-mono text-sm wrap-anywhere text-muted">
            {attackPlan.request.method} {attackPlan.request.path}
          </p>
          <ol className="mt-2 max-w-prose list-decimal space-y-1 pl-5">
            {attackPlan.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </>
      )}
      {patchDiff !== null && (
        <div className="mt-4">
          <CodeBlock label="Suggested patch" code={patchDiff} />
        </div>
      )}
    </section>
  );
}

export function ScanResult({ result }: Readonly<{ result: ScanResponse }>) {
  return (
    <div className="mt-8 space-y-8">
      <p className="max-w-prose">
        Received {plural(result.scannedFiles.length, "file")}.
        {result.skippedFiles > 0 &&
          ` ${plural(result.skippedFiles, "more file")} did not fit the limit and were not checked.`}
        {result.redactions.length > 0 &&
          ` Masked ${plural(result.redactions.length, "secret")} before the AI step.`}
      </p>
      <Findings result={result} />
      <Packages packages={result.packages} />
      {result.engine === "live" && <AttackPlanView audit={result.audit} />}
    </div>
  );
}
