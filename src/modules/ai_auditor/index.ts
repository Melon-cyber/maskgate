/** Публичный интерфейс модуля ai_auditor (владелец — Claude). Только для серверного кода. */
export { createGeminiClient, type GeminiDeps, type GeminiFailure } from "./adapters/gemini";
export { audit, type AuditInput, type LlmClient, type LlmRequest, type Report } from "./service";
