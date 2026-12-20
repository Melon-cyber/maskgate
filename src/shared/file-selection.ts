/** Какие файлы проекта проверять. Чистые функции: одни правила для GitHub и CLI. */
import type { SourceFile } from "./contracts/source";

export type FileEntry = Readonly<{ path: string; size: number }>;
export type Limits = Readonly<{ maxFiles: number; maxTotalBytes: number }>;
export type Selection = Readonly<{ selected: readonly FileEntry[]; skipped: number }>;

const SKIPPED_DIRS: ReadonlySet<string> = new Set([
  "node_modules",
  ".git",
  ".next",
  ".venv",
  "venv",
  "dist",
  "build",
  "out",
  "coverage",
  "vendor",
  "__pycache__",
]);

export const isSkippedDir = (name: string): boolean => SKIPPED_DIRS.has(name);

/** Меньше — важнее; undefined — файл не проверяем. */
function priorityOf(path: string): number | undefined {
  const parts = path.split("/");
  const name = parts.at(-1) ?? "";
  if (parts.slice(0, -1).some(isSkippedDir)) return undefined;
  if (/\.min\.js$|\.d\.ts$/.test(name)) return undefined;
  if (name === "package.json" || /^requirements[\w.-]*\.txt$/.test(name)) return 0;
  if (name.startsWith(".env")) return 1;
  if (name.endsWith(".sql")) return 2;
  if (!/\.(?:[cm]?[jt]sx?|py)$/.test(name)) return undefined;
  if (/\.(?:test|spec)\./.test(name)) return 6;
  if (/(?:^|\/)(?:api|routes?|server|controllers?)\//.test(path)) return 3;
  return /supabase|auth|db|database|middleware|config/i.test(path) ? 4 : 5;
}

export function selectFiles(entries: readonly FileEntry[], limits: Limits): Selection {
  const ranked = entries
    .flatMap((entry) => {
      const priority = priorityOf(entry.path);
      return priority === undefined ? [] : [{ entry, priority }];
    })
    .sort((a, b) => a.priority - b.priority || (a.entry.path < b.entry.path ? -1 : 1));
  const picked = ranked.reduce<Readonly<{ files: readonly FileEntry[]; bytes: number }>>(
    (acc, { entry }) =>
      acc.files.length < limits.maxFiles && acc.bytes + entry.size <= limits.maxTotalBytes
        ? { files: [...acc.files, entry], bytes: acc.bytes + entry.size }
        : acc,
    { files: [], bytes: 0 },
  );
  return { selected: picked.files, skipped: ranked.length - picked.files.length };
}

export const byteLength = (text: string): number => new TextEncoder().encode(text).length;

export type IngestedSource = Readonly<{ files: readonly SourceFile[]; skipped: number }>;
