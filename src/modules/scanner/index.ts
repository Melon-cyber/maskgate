// STUB
/**
 * Временная заглушка сканера (владелец модуля — ChatGPT, ADR 0003 и 0004): заменить целиком.
 * Ничего не проверяет, поэтому всегда BLOCK и не отдаёт файлы дальше: код без маскировки
 * не должен попасть в LLM.
 */
import type { Scanner } from "@/shared/contracts/engines";

export const scanner: Scanner = {
  engine: "stub",
  scan: () =>
    Promise.resolve({
      engine: "stub",
      scorecard: {
        verdict: "BLOCK",
        counts: { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 },
        reasons: ["The scanner engine is not connected, so nothing was checked."],
      },
      findings: [],
      packages: [],
      redactions: [],
      maskedFiles: [],
    }),
};
