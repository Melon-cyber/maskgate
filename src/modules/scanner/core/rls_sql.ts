/** Статический линтер (AC-3): RLS в SQL-миграциях, SQL из шаблонных строк, N+1, проверка владельца. */
import { isCodeFile, isSqlFile, lineAt } from "./text";
import type { RawFinding } from "./scoring";
import type { SourceFile } from "@/shared/contracts/source";

const normalizeTable = (name: string): string =>
  name
    .replace(/"/g, "")
    .toLowerCase()
    .replace(/^public\./, "");

/** Имя таблицы без «IF [NOT] EXISTS» и «ONLY». */
const tableName = (clause: string): string =>
  clause
    .trim()
    .split(/\s+/)
    .filter((w) => !/^(?:if|not|exists|only)$/i.test(w))
    .at(-1) ?? "";

const isPublic = (name: string): boolean => !normalizeTable(name).includes(".");

function rlsFindings(files: readonly SourceFile[]): readonly RawFinding[] {
  const sql = files.filter((f) => isSqlFile(f.path));
  const enabled = new Set(
    sql.flatMap((f) =>
      [
        ...f.content.matchAll(/ALTER\s+TABLE\s+([^;]{1,200}?)\s+ENABLE\s+ROW\s+LEVEL\s+SECURITY/gi),
      ].map((m) => normalizeTable(tableName(m[1] ?? ""))),
    ),
  );
  const disabled = sql.flatMap((f) =>
    [...f.content.matchAll(/CREATE\s+TABLE\s+([^(;]{1,200})\(/gi)].flatMap((m): RawFinding[] => {
      const table = tableName(m[1] ?? "");
      if (!isPublic(table) || enabled.has(normalizeTable(table))) return [];
      return [
        {
          rule: "RLS_DISABLED",
          severity: "CRITICAL",
          title: `Table ${normalizeTable(table)} has no row level security`,
          file: f.path,
          line: lineAt(f.content, m.index),
          owasp: "A01",
          recommendation: `Add ALTER TABLE ${normalizeTable(table)} ENABLE ROW LEVEL SECURITY and a policy that compares the owner with auth.uid().`,
        },
      ];
    }),
  );
  const permissive = sql.flatMap((f) =>
    [...f.content.matchAll(/CREATE\s+POLICY[^;]*?\b(?:USING|WITH\s+CHECK)\s*\(\s*true\s*\)/gi)].map(
      (m): RawFinding => ({
        rule: "RLS_PERMISSIVE_POLICY",
        severity: "CRITICAL",
        title: "Policy lets every user through",
        file: f.path,
        line: lineAt(f.content, m.index + m[0].search(/\b(?:USING|WITH\s+CHECK)\s*\(/i)),
        owasp: "A01",
        recommendation: "Replace (true) with a check such as owner_id = auth.uid().",
      }),
    ),
  );
  return [...disabled, ...permissive];
}

const SQL_VERB =
  /\b(?:SELECT\s[\s\S]*?\sFROM|INSERT\s+INTO|UPDATE\s+[\w."]+\s+SET|DELETE\s+FROM)\b/i;
const USER_INPUT = /\b(?:req|request|params|query|body|input|args|search|searchParams|form)\b/;

function injection(file: SourceFile, start: number, fragment: string): RawFinding {
  const critical = USER_INPUT.test(fragment);
  return {
    rule: "SQL_INJECTION",
    severity: critical ? "CRITICAL" : "HIGH",
    title: critical ? "SQL built from request input" : "SQL built by string interpolation",
    file: file.path,
    line: lineAt(file.content, start),
    owasp: "A03",
    recommendation: "Pass values as query parameters ($1, ?) or use a tagged sql`` helper.",
  };
}

function sqlInjectionFindings(file: SourceFile): readonly RawFinding[] {
  const text = file.content;
  // Шаблонная строка без тега: перед обратной кавычкой нет имени (sql`` и $queryRaw`` безопасны).
  const templates = [...text.matchAll(/`(?:[^`\\]|\\[\s\S])*`/g)].flatMap((m) => {
    const before = text.slice(Math.max(0, m.index - 1), m.index);
    const tagged = /[\w$.]/.test(before);
    return !tagged && SQL_VERB.test(m[0]) && m[0].includes("${")
      ? [injection(file, m.index, m[0])]
      : [];
  });
  const concatenated = [
    ...text.matchAll(/["'](?:SELECT|INSERT|UPDATE|DELETE)\b[^"'\n]*["']\s*\+\s*[\w.[\]]+/gi),
  ].map((m) => injection(file, m.index, m[0]));
  const pythonF = [
    ...text.matchAll(/\bf["'](?:SELECT|INSERT|UPDATE|DELETE)\b[^"'\n]*\{[^}\n]+\}/gi),
  ].map((m) => injection(file, m.index, m[0]));
  return [...templates, ...concatenated, ...pythonF];
}

const LOOP = /\bfor\s*\(|\bfor\s+\w+\s+in\b|\.(?:map|forEach)\(\s*async\b/;
const QUERY =
  /\bawait\b.*\b(?:query|execute|find\w*|select|from|get|fetchOne|fetchAll)\s*\(|\bcursor\.execute\(/;

function nPlusOneFindings(file: SourceFile): readonly RawFinding[] {
  const lines = file.content.split("\n");
  return lines.flatMap((line, index): RawFinding[] => {
    if (!LOOP.test(line)) return [];
    const bodyLine = lines.slice(index + 1, index + 7).findIndex((l) => QUERY.test(l));
    if (bodyLine < 0) return [];
    return [
      {
        rule: "N_PLUS_ONE_QUERY",
        severity: "MEDIUM",
        title: "Database query inside a loop",
        file: file.path,
        line: index + bodyLine + 2,
        owasp: null,
        recommendation: "Load all rows in one query (WHERE id IN (...) or a join) before the loop.",
      },
    ];
  });
}

const LOADS_BY_ID =
  /\.eq\(\s*["']id["']|findById|findUnique|findOne|\bwhere\b[^\n]{0,40}\bid\b|WHERE\s+id\s*=/i;
const OWNER_CHECK = /owner|user_?id|tenant|account_?id|org_?id|auth\.uid|session\.user/i;

/** Подозрение на IDOR: доказывает его только лаборатория, поэтому HIGH, а не CRITICAL. */
function ownershipFindings(file: SourceFile): readonly RawFinding[] {
  if (!/(?:^|\/)api\//.test(file.path) || !/\bparams\b/.test(file.content)) return [];
  const match = LOADS_BY_ID.exec(file.content);
  if (match === null || OWNER_CHECK.test(file.content)) return [];
  return [
    {
      rule: "MISSING_OWNERSHIP_CHECK",
      severity: "HIGH",
      title: "Record loaded by id without an owner check",
      file: file.path,
      line: lineAt(file.content, match.index),
      owasp: "A01",
      recommendation:
        "Compare the record's owner with the signed-in user and answer 403 when they differ.",
    },
  ];
}

export function lintFindings(files: readonly SourceFile[]): readonly RawFinding[] {
  const code = files.filter((f) => isCodeFile(f.path));
  return [
    ...rlsFindings(files),
    ...code.flatMap(sqlInjectionFindings),
    ...code.flatMap(nPlusOneFindings),
    ...code.flatMap(ownershipFindings),
  ];
}
