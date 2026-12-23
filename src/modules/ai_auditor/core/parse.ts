/** Ответ модели → Zod → проверка против фактов. Любое расхождение даёт undefined (сработает fallback). */
import { z } from "zod";

import { type AiAudit, AttackPlanSchema } from "@/shared/contracts/ai";

const ModelReplySchema = z.object({
  attackPlan: AttackPlanSchema,
  explanation: z.string().trim().min(8).max(900),
  patchDiff: z.string().max(6_000),
});

/** Вердикт выносит код: слова модели о готовности к релизу, безопасности и «доказанности» не пропускаем. */
const VERDICT_CLAIM =
  /\b(?:SHIP|BLOCK|EXPLOIT[_ ]PROVEN|PATCH[_ ]VERIFIED)\b|\b(?:safe|ready|ok(?:ay)?) to (?:ship|deploy|merge|release)\b|\b(?:is|are|now) (?:fully |completely )?(?:secure|safe)\b|\bno vulnerabilit|\b(?:was|were|been) (?:exploited|proven|confirmed|verified)\b/i;

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, "")) as unknown;
  } catch {
    return undefined;
  }
}

/** Патч обязан менять ровно один файл — цель атаки. */
export function diffTouchesOnly(diff: string, file: string): boolean {
  const lines = diff.split(/\r?\n/);
  const targets = lines.filter((l) => l.startsWith("+++ ")).map((l) => l.slice(4).trim());
  const sources = lines.filter((l) => l.startsWith("--- ")).map((l) => l.slice(4).trim());
  return (
    targets.length === 1 &&
    sources.length === 1 &&
    targets[0] === `b/${file}` &&
    sources[0] === `a/${file}` &&
    lines.some((l) => l.startsWith("@@")) &&
    lines.some((l) => /^\+(?!\+\+ )/.test(l))
  );
}

export function parseAudit(text: string, knownFiles: readonly string[]): AiAudit | undefined {
  const parsed = ModelReplySchema.safeParse(parseJson(text));
  if (!parsed.success) return undefined;
  const { explanation, patchDiff } = parsed.data;
  // Замер 2026-12-23: Gemini пишет "/src/app/..." вместо "src/app/...". Ведущий "/" снимаем, только если
  // после этого путь совпал с проверенным файлом; любой другой путь по-прежнему отклоняется.
  const targetFile = knownFiles.find(
    (f) => f === parsed.data.attackPlan.targetFile.replace(/^\//, ""),
  );
  if (targetFile === undefined) return undefined;
  const attackPlan = { ...parsed.data.attackPlan, targetFile };
  if (!diffTouchesOnly(patchDiff, targetFile)) return undefined;
  const prose = [attackPlan.title, ...attackPlan.steps, explanation].join("\n");
  if (VERDICT_CLAIM.test(prose)) return undefined;
  return { aiMode: "gemini", attackPlan, explanation, patchDiff };
}
