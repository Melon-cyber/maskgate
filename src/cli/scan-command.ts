/** Команда `maskgate scan <dir> [--json]`: файлы → сканер → отчёт. Код выхода: 0 SHIP, 1 BLOCK, 2 ошибка. */
import { type FileEntry, type IngestedSource, selectFiles } from "@/shared/file-selection";
import type { Scanner } from "@/shared/contracts/engines";
import type { ScanReport } from "@/shared/contracts/scan";

const CLI_LIMITS = { maxFiles: 2_000, maxTotalBytes: 20 * 1024 * 1024 } as const;

export const USAGE = "Usage: npm run cli -- scan <dir> [--json]";

export type CliDeps = Readonly<{
  listFiles: (dir: string) => Promise<readonly FileEntry[]>;
  readFile: (dir: string, path: string) => Promise<string>;
  scanner: Scanner;
  fetch: typeof fetch;
  out: (text: string) => void;
  err: (text: string) => void;
}>;

async function load(dir: string, deps: CliDeps): Promise<IngestedSource> {
  const { selected, skipped } = selectFiles(await deps.listFiles(dir), CLI_LIMITS);
  const files = await Promise.all(
    selected.map(async ({ path }) => ({ path, content: await deps.readFile(dir, path) })),
  );
  return { files, skipped };
}

export function formatReport(report: ScanReport, source: IngestedSource): string {
  const { scorecard } = report;
  return [
    `MaskGate: ${scorecard.verdict}`,
    `Files read: ${String(source.files.length)}, skipped over the limit: ${String(source.skipped)}`,
    ...scorecard.reasons.map((reason) => `Reason: ${reason}`),
    ...report.findings.map(
      (f) =>
        `${f.severity} ${f.rule} ${f.file}:${String(f.line)} ${f.title}\n  ${f.recommendation}`,
    ),
    ...report.packages
      .filter((p) => p.status === "UNVERIFIED_NETWORK")
      .map((p) => `Not verified, registry unreachable: ${p.name} (${p.ecosystem})`),
  ].join("\n");
}

export async function runCli(args: readonly string[], deps: CliDeps): Promise<number> {
  const json = args.includes("--json");
  const [command, dir, ...rest] = args.filter((a) => a !== "--json");
  if (command !== "scan" || dir === undefined || rest.length > 0 || dir.startsWith("-")) {
    deps.err(USAGE);
    return 2;
  }
  try {
    const source = await load(dir, deps);
    if (source.files.length === 0) {
      deps.err(`No files to check in ${dir}`);
      return 2;
    }
    const report = await deps.scanner.scan(source.files, { fetch: deps.fetch });
    const { maskedFiles, ...facts } = report;
    deps.out(
      json
        ? JSON.stringify(
            { ...facts, filesChecked: source.files.length, skippedFiles: source.skipped },
            null,
            2,
          )
        : formatReport({ ...facts, maskedFiles }, source),
    );
    return report.scorecard.verdict === "SHIP" ? 0 : 1;
  } catch (error) {
    deps.err(`Scan failed: ${error instanceof Error ? error.message : "unknown error"}`);
    return 2;
  }
}
