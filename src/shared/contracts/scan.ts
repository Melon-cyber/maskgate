/** Отчёт сканера и вердикт гейта. SHIP/BLOCK считает только код. */
import { z } from "zod";

import { FindingSchema, PackageCheckSchema, RedactionSchema } from "./finding";
import { SourceFileSchema } from "./source";

export const VerdictSchema = z.enum(["SHIP", "BLOCK"]);
export type Verdict = z.infer<typeof VerdictSchema>;

/** live — настоящий движок; stub — заглушка, её результатам верить нельзя. */
export const EngineSchema = z.enum(["live", "stub"]);
export type Engine = z.infer<typeof EngineSchema>;

const count = z.int().nonnegative();

export const GateScorecardSchema = z
  .strictObject({
    verdict: VerdictSchema,
    counts: z.strictObject({ CRITICAL: count, HIGH: count, MEDIUM: count, LOW: count }).readonly(),
    /** Почему такой вердикт; для BLOCK список не пуст. */
    reasons: z.array(z.string().min(1)).readonly(),
  })
  .refine((card) => card.verdict === "SHIP" || card.reasons.length > 0, {
    error: "BLOCK needs a reason",
  })
  .refine((card) => card.verdict === "BLOCK" || card.counts.CRITICAL === 0, {
    error: "SHIP is impossible with CRITICAL findings",
  })
  .readonly();
export type GateScorecard = z.infer<typeof GateScorecardSchema>;

export const ScanReportSchema = z
  .strictObject({
    engine: EngineSchema,
    scorecard: GateScorecardSchema,
    findings: z.array(FindingSchema).readonly(),
    packages: z.array(PackageCheckSchema).readonly(),
    redactions: z.array(RedactionSchema).readonly(),
    /** Единственная версия кода, которую разрешено передавать в ai_auditor. */
    maskedFiles: z.array(SourceFileSchema).readonly(),
  })
  .refine((report) => report.engine === "live" || report.scorecard.verdict === "BLOCK", {
    error: "a stub engine can never SHIP",
  })
  .readonly();
export type ScanReport = z.infer<typeof ScanReportSchema>;
