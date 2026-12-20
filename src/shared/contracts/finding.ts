/** Находка сканера: факт, который установил код, а не модель. */
import { z } from "zod";

export const SeveritySchema = z.enum(["CRITICAL", "HIGH", "MEDIUM", "LOW"]);
export type Severity = z.infer<typeof SeveritySchema>;

export const RuleSchema = z.enum([
  "HARDCODED_SECRET",
  "SLOPSQUATTING_RISK",
  "RLS_DISABLED",
  "RLS_PERMISSIVE_POLICY",
  "SQL_INJECTION",
  "N_PLUS_ONE_QUERY",
  "MISSING_OWNERSHIP_CHECK",
]);
export type Rule = z.infer<typeof RuleSchema>;

export const FindingSchema = z
  .strictObject({
    id: z.string().min(1),
    rule: RuleSchema,
    severity: SeveritySchema,
    title: z.string().min(1),
    file: z.string().min(1),
    /** Номер строки с единицы. */
    line: z.int().positive(),
    /** Категория OWASP Top 10, например A01 или A03; null — если не применима. */
    owasp: z
      .string()
      .regex(/^A(0[1-9]|10)$/)
      .nullable(),
    /** Фрагмент кода ПОСЛЕ маскировки: исходного секрета здесь быть не может. */
    evidence: z.string().max(400),
    recommendation: z.string().min(1),
  })
  .readonly();
export type Finding = z.infer<typeof FindingSchema>;

/** Что замаскировано. Само значение секрета не хранится нигде. */
export const RedactionSchema = z
  .strictObject({
    placeholder: z.string().regex(/^\[REDACTED_SECRET_\d+\]$/),
    kind: z.string().min(1),
    file: z.string().min(1),
    line: z.int().positive(),
  })
  .readonly();
export type Redaction = z.infer<typeof RedactionSchema>;

export const PackageCheckSchema = z
  .strictObject({
    name: z.string().min(1),
    ecosystem: z.enum(["npm", "pypi"]),
    status: z.enum(["VERIFIED", "SLOPSQUATTING_RISK", "UNVERIFIED_NETWORK"]),
    manifest: z.string().min(1),
    registryUrl: z.url({ protocol: /^https$/ }),
    /** Код ответа реестра; null — ответа не было (сетевая ошибка). */
    httpStatus: z.int().nullable(),
  })
  .readonly();
export type PackageCheck = z.infer<typeof PackageCheckSchema>;
