/**
 * Поиск и маскировка секретов (AC-1). Одинаковое значение получает одну и ту же метку во всех файлах.
 * Само значение секрета дальше этого файла не уходит: наружу идут только метка, вид и строка.
 */
import type { Redaction } from "@/shared/contracts/finding";
import type { SourceFile } from "@/shared/contracts/source";

import { lineAt } from "./text";

type Shape = Readonly<{ kind: string; pattern: RegExp; group: number }>;

/** group — номер группы со значением секрета (0 — всё совпадение). */
const SHAPES: readonly Shape[] = [
  {
    kind: "Private key",
    pattern:
      /-----BEGIN [A-Z ]{0,30}PRIVATE KEY-----[\s\S]{0,8000}?-----END [A-Z ]{0,30}PRIVATE KEY-----/g,
    group: 0,
  },
  { kind: "JSON Web Token", pattern: /\beyJ[\w-]{8,}\.eyJ[\w-]{8,}\.[\w-]{8,}/g, group: 0 },
  { kind: "AWS access key", pattern: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g, group: 0 },
  { kind: "Stripe secret key", pattern: /\b(?:sk|rk)_(?:live|test)_[0-9A-Za-z]{10,}/g, group: 0 },
  { kind: "Google API key", pattern: /\bAIza[\w-]{35}/g, group: 0 },
  {
    kind: "GitHub token",
    pattern: /\b(?:gh[pousr]_[0-9A-Za-z]{20,}|github_pat_\w{20,})/g,
    group: 0,
  },
  { kind: "Slack token", pattern: /\bxox[abprs]-[\w-]{10,}/g, group: 0 },
  { kind: "OpenAI API key", pattern: /\bsk-(?:proj-)?[\w-]{20,}/g, group: 0 },
  { kind: "Supabase secret key", pattern: /\bsb_secret_[\w-]{10,}/g, group: 0 },
  {
    kind: "Password in a connection string",
    pattern: /\b[a-z][a-z0-9+]{1,20}:\/\/[^\s:@/"'`]{1,100}:([^\s:@/"'`]{4,200})@/gi,
    group: 1,
  },
  {
    kind: "Hardcoded credential",
    pattern:
      /\b\w{0,40}(?:secret|password|passwd|api_?key|access_?token|auth_?token|private_?key|service_?role)\w{0,40}["']?\s{0,5}[:=]\s{0,5}["'`]([^"'`\s]{12,300})["'`]/gi,
    group: 1,
  },
  {
    kind: "Credential in an env file",
    pattern:
      /^\s{0,8}(?:export\s)?\s{0,4}\w{0,40}(?:SECRET|PASSWORD|TOKEN|API_KEY|PRIVATE_KEY|SERVICE_ROLE)\w{0,40}\s{0,3}=\s{0,3}["']?([^"'\s#]{8,300})/gim,
    group: 1,
  },
];

/** Значения-заготовки вроде "your-api-key" или "${API_KEY}" — не секреты. */
const PLACEHOLDER =
  /^\[REDACTED|[<>${}]|example|your[_-]|changeme|placeholder|x{4,}|\*{4,}|process\.env|^(.)\1+$/i;

type Hit = Readonly<{ start: number; end: number; kind: string; value: string }>;

function hitsIn(text: string): readonly Hit[] {
  const all = SHAPES.flatMap((shape) =>
    [...text.matchAll(shape.pattern)].flatMap((m): Hit[] => {
      const value = m[shape.group];
      if (value === undefined || PLACEHOLDER.test(value)) return [];
      const start = m.index + m[0].indexOf(value);
      return [{ start, end: start + value.length, kind: shape.kind, value }];
    }),
  );
  // Пересечения: побеждает более раннее, затем более длинное совпадение.
  const sorted = [...all].sort((a, b) => a.start - b.start || b.end - a.end);
  return sorted.reduce<readonly Hit[]>(
    (kept, hit) => ((kept.at(-1)?.end ?? -1) > hit.start ? kept : [...kept, hit]),
    [],
  );
}

export type MaskResult = Readonly<{
  files: readonly SourceFile[];
  redactions: readonly Redaction[];
}>;

type Acc = Readonly<{
  files: readonly SourceFile[];
  redactions: readonly Redaction[];
  labels: ReadonlyMap<string, string>;
}>;

export function maskSecrets(files: readonly SourceFile[]): MaskResult {
  const result = files.reduce<Acc>(
    (acc, file) => {
      const hits = hitsIn(file.content);
      const labels = hits.reduce<ReadonlyMap<string, string>>(
        (map, hit) =>
          map.has(hit.value)
            ? map
            : new Map([...map, [hit.value, `[REDACTED_SECRET_${String(map.size + 1)}]`]]),
        acc.labels,
      );
      const label = (hit: Hit): string => labels.get(hit.value) ?? "[REDACTED_SECRET_0]";
      const content = hits.reduceRight(
        (text, hit) => `${text.slice(0, hit.start)}${label(hit)}${text.slice(hit.end)}`,
        file.content,
      );
      const redactions = hits.map((hit) => ({
        placeholder: label(hit),
        kind: hit.kind,
        file: file.path,
        line: lineAt(file.content, hit.start),
      }));
      return {
        files: [...acc.files, { path: file.path, content }],
        redactions: [...acc.redactions, ...redactions],
        labels,
      };
    },
    { files: [], redactions: [], labels: new Map() },
  );
  return { files: result.files, redactions: result.redactions };
}
