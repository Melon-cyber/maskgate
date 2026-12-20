/** Общий конвейер проверки: сканер (маскировка и вердикт) → ai_auditor на маскированном коде. */
import { audit, type LlmClient, type Report } from "@/modules/ai_auditor";
import { scanner } from "@/modules/scanner";
import type { ScanResponse } from "@/shared/contracts/api";
import type { Scanner } from "@/shared/contracts/engines";
import type { IngestedSource } from "@/shared/file-selection";

export type PipelineDeps = Readonly<{
  scanner: Scanner;
  fetch: typeof fetch;
  llm: LlmClient | undefined;
  report: Report;
}>;

export async function runScan(
  label: string,
  source: IngestedSource,
  deps: PipelineDeps,
): Promise<ScanResponse> {
  const { maskedFiles, ...facts } = await deps.scanner.scan(source.files, { fetch: deps.fetch });
  return {
    source: label,
    ...facts,
    scannedFiles: source.files.map((f) => f.path),
    skippedFiles: source.skipped,
    audit: await audit({ maskedFiles, findings: facts.findings }, deps.llm, deps.report),
  };
}

export const defaultScanner: Scanner = scanner;
