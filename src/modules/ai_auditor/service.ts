/**
 * Оболочка ai_auditor: защита от секретов → Gemini → проверка ответа → детерминированный fallback.
 * Никогда не бросает и не выносит вердикт: SHIP/BLOCK считает сканер.
 */
import type { AiAudit } from "@/shared/contracts/ai";
import type { Finding } from "@/shared/contracts/finding";
import type { SourceFile } from "@/shared/contracts/source";

import { fallbackAudit } from "./core/fallback";
import { parseAudit } from "./core/parse";
import { AUDIT_SYSTEM, auditPrompt } from "./core/prompt";
import { looksLikeSecret } from "./core/secret-guard";

export type LlmRequest = Readonly<{ system: string; prompt: string; temperature: number }>;
/** Текст JSON-ответа модели или undefined, если модель недоступна. */
export type LlmClient = (req: LlmRequest) => Promise<string | undefined>;
export type Report = (message: string) => void;

export type AuditInput = Readonly<{
  /** Только ScanReport.maskedFiles, никогда не исходный код. */
  maskedFiles: readonly SourceFile[];
  findings: readonly Finding[];
}>;

export async function audit(
  input: AuditInput,
  llm: LlmClient | undefined,
  report: Report = () => undefined,
): Promise<AiAudit> {
  const { maskedFiles, findings } = input;
  const offline = fallbackAudit(maskedFiles, findings);
  if (llm === undefined || maskedFiles.length === 0) return offline;
  const prompt = auditPrompt(maskedFiles, findings);
  if (looksLikeSecret(prompt)) {
    report("[ai_auditor] possible unmasked secret, model not called; using fallback");
    return offline;
  }
  const text = await llm({ system: AUDIT_SYSTEM, prompt, temperature: 0.2 });
  if (text === undefined) return offline;
  const reply = parseAudit(
    text,
    maskedFiles.map((f) => f.path),
  );
  if (reply === undefined) report("[ai_auditor] unusable model output, using fallback");
  return reply ?? offline;
}
