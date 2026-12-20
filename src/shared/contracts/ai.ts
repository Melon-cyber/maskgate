/** Ответ ai_auditor: гипотеза атаки и патч. Это совет: вердикт модель не выносит. */
import { z } from "zod";

export const AttackPlanSchema = z
  .strictObject({
    title: z.string().trim().min(4).max(120),
    /** Файл из проверенного набора, на который нацелена атака. */
    targetFile: z.string().min(1).max(300),
    request: z
      .strictObject({
        method: z.enum(["GET", "POST", "PUT", "PATCH", "DELETE"]),
        path: z
          .string()
          .regex(/^\/[^\s]*$/)
          .max(200),
      })
      .readonly(),
    steps: z.array(z.string().trim().min(4).max(240)).min(1).max(5).readonly(),
    expectedVulnerableStatus: z.int().min(200).max(299),
    expectedPatchedStatus: z.int().min(400).max(499),
  })
  .readonly();
export type AttackPlan = z.infer<typeof AttackPlanSchema>;

export const AiAuditSchema = z
  .strictObject({
    aiMode: z.enum(["gemini", "fallback"]),
    attackPlan: AttackPlanSchema.nullable(),
    explanation: z.string().trim().min(8).max(900),
    patchDiff: z.string().max(6_000).nullable(),
  })
  .readonly();
export type AiAudit = z.infer<typeof AiAuditSchema>;
