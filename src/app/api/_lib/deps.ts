/**
 * Точка сборки серверных зависимостей: env → настройки → клиенты и лимиты.
 * Только для роутов app/api: ключи не покидают сервер (server-only ломает сборку клиентского импорта).
 */
import "server-only";

import { createGeminiClient, type LlmClient, type Report } from "@/modules/ai_auditor";
import type { GithubDeps } from "@/modules/github_ingest";
import { loadSettings } from "@/shared/config";

import { clientIdOf, problem } from "./http";
import { createRateLimiter } from "./rate-limit";

const WINDOW_MS = 10 * 60_000;

export const aiReport: Report = (message) => {
  console.warn(message);
};

const allowScan = createRateLimiter(30, WINDOW_MS);
const allowLab = createRateLimiter(60, WINDOW_MS);
/** Вызовы Gemini: сверх лимита ответит fallback, а не ошибка. */
const allowAi = createRateLimiter(12, WINDOW_MS);

const LIMITERS = { scan: allowScan, lab: allowLab } as const;

/** Ответ 429, если клиент исчерпал лимит; иначе undefined. */
export function rateLimited(request: Request, bucket: keyof typeof LIMITERS): Response | undefined {
  return LIMITERS[bucket](clientIdOf(request), Date.now())
    ? undefined
    : problem(429, "too_many_requests");
}

/** LLM-клиент или undefined (нет ключа или клиент исчерпал лимит) — тогда сработает fallback. */
export function aiClientFor(request: Request): LlmClient | undefined {
  const settings = loadSettings(process.env);
  if (settings.geminiApiKey === undefined) return undefined;
  if (!allowAi(clientIdOf(request), Date.now())) {
    aiReport("[ai_auditor] rate limit reached for a client; using deterministic fallback");
    return undefined;
  }
  return createGeminiClient(
    {
      fetch,
      apiKey: settings.geminiApiKey,
      models: settings.geminiModels,
      timeoutMs: settings.aiTimeoutMs,
    },
    (reason) => {
      aiReport(`[ai_auditor] Gemini unavailable (${reason}); using deterministic fallback`);
    },
  );
}

/** AC-7: весь аудит репозитория < 15 с, бюджет: GitHub 4 + сканер 4 + Gemini 6. */
export const githubDeps = (): GithubDeps => ({
  fetch,
  timeoutMs: 4_000,
  token: loadSettings(process.env).githubToken,
});
