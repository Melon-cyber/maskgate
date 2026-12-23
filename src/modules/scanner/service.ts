/** Сканер: маскировка → линтер по маскированному коду → реестры → вердикт. */
import type { ScannerDeps } from "@/shared/contracts/engines";
import type { ScanReport } from "@/shared/contracts/scan";
import type { SourceFile } from "@/shared/contracts/source";

import { checkPackages } from "./adapters/registry";
import { dependenciesOf } from "./core/manifests";
import { lintFindings } from "./core/rls_sql";
import { finalize, packageFindings, score, secretFindings } from "./core/scoring";
import { maskSecrets } from "./core/secrets";

/** Бюджет AC-7: GitHub 4 с + сканер 4 с + Gemini 6 с. */
export const REGISTRY_TIMEOUT_MS = 3_500;

export async function scan(files: readonly SourceFile[], deps: ScannerDeps): Promise<ScanReport> {
  const masked = maskSecrets(files);
  const dependencies = dependenciesOf(masked.files);
  const packages = await checkPackages(dependencies, {
    fetch: deps.fetch,
    timeoutMs: REGISTRY_TIMEOUT_MS,
  });
  const findings = finalize(
    [
      ...secretFindings(masked.redactions),
      ...lintFindings(masked.files),
      ...packageFindings(dependencies, packages),
    ],
    masked.files,
  );
  return {
    engine: "live",
    scorecard: score(findings, packages),
    findings,
    packages,
    redactions: masked.redactions,
    maskedFiles: masked.files,
  };
}
