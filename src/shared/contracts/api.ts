/** Запросы и ответы HTTP API. */
import { z } from "zod";

import { AiAuditSchema } from "./ai";
import { FindingSchema, PackageCheckSchema, RedactionSchema } from "./finding";
import { EngineSchema, GateScorecardSchema } from "./scan";
import { SourceFilesSchema } from "./source";

export const ScanCodeRequestSchema = z.strictObject({ files: SourceFilesSchema }).readonly();

export const ScanGithubRequestSchema = z
  .strictObject({ url: z.string().min(1).max(300) })
  .readonly();

/** Запрос лаборатории: тело обязательно, но пока без параметров. */
export const LabRequestSchema = z.strictObject({}).readonly();

export const ScanResponseSchema = z
  .strictObject({
    source: z.string(),
    engine: EngineSchema,
    scorecard: GateScorecardSchema,
    findings: z.array(FindingSchema).readonly(),
    packages: z.array(PackageCheckSchema).readonly(),
    redactions: z.array(RedactionSchema).readonly(),
    scannedFiles: z.array(z.string()).readonly(),
    /** Подходящие файлы, которые не вошли в лимит: пользователь должен о них знать. */
    skippedFiles: z.int().nonnegative(),
    audit: AiAuditSchema,
  })
  .readonly();
export type ScanResponse = z.infer<typeof ScanResponseSchema>;

export const ApiErrorSchema = z.object({ error: z.string() }).readonly();
