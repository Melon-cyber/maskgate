/** Live Exploit Lab: сценарий VibeInvoices и трасса настоящего запроса. */
import { z } from "zod";

import { EngineSchema, GateScorecardSchema } from "./scan";
import { SourceFileSchema } from "./source";

export const LabModeSchema = z.enum(["vulnerable", "patched"]);
export type LabMode = z.infer<typeof LabModeSchema>;

const HeadersSchema = z.record(z.string(), z.string()).readonly();

export const HttpExchangeSchema = z
  .strictObject({
    request: z
      .strictObject({ method: z.string(), url: z.url(), headers: HeadersSchema })
      .readonly(),
    response: z
      .strictObject({ status: z.int(), headers: HeadersSchema, body: z.string() })
      .readonly(),
  })
  .readonly();
export type HttpExchange = z.infer<typeof HttpExchangeSchema>;

export const ExploitStatusSchema = z.enum(["EXPLOIT_PROVEN", "PATCH_VERIFIED", "NOT_PROVEN"]);
export type ExploitStatus = z.infer<typeof ExploitStatusSchema>;

export const ExploitTraceSchema = z
  .strictObject({
    status: ExploitStatusSchema,
    exchange: HttpExchangeSchema,
    /** Команда, которая повторяет тот же запрос к живому серверу. */
    curl: z.string().min(1),
    /** Автотест Vitest: падает на уязвимом коде, проходит на исправленном. */
    vitestTest: z.string().min(1),
  })
  // Статус обязан совпадать с тем, что реально ответил сервер (AC-5, AC-6).
  .refine((t) => t.status !== "EXPLOIT_PROVEN" || t.exchange.response.status === 200, {
    error: "EXPLOIT_PROVEN needs HTTP 200",
  })
  .refine((t) => t.status !== "PATCH_VERIFIED" || t.exchange.response.status === 403, {
    error: "PATCH_VERIFIED needs HTTP 403",
  })
  .readonly();
export type ExploitTrace = z.infer<typeof ExploitTraceSchema>;

export const LabScenarioSchema = z
  .strictObject({
    attacker: z.string().min(1),
    victim: z.string().min(1),
    invoiceId: z.string().min(1),
    bugs: z.array(z.strictObject({ title: z.string(), detail: z.string() }).readonly()).readonly(),
    patchDiff: z.string().nullable(),
    /** Исходники мини-SaaS в двух состояниях: гейт лаборатории считает по ним сканер. */
    files: z
      .strictObject({
        vulnerable: z.array(SourceFileSchema).readonly(),
        patched: z.array(SourceFileSchema).readonly(),
      })
      .readonly(),
  })
  .readonly();
export type LabScenario = z.infer<typeof LabScenarioSchema>;

/** Ответ /api/lab/attack и /api/lab/verify-patch. trace = null, пока движок — заглушка. */
export const LabResponseSchema = z
  .strictObject({
    engine: EngineSchema,
    trace: ExploitTraceSchema.nullable(),
    patchDiff: z.string().nullable(),
    gate: GateScorecardSchema,
  })
  .readonly();
export type LabResponse = z.infer<typeof LabResponseSchema>;
