/** Исходные файлы, которые попадают на проверку, и лимиты их объёма. */
import { z } from "zod";

/** Лимиты веб-проверки (AC-7): до 20 ключевых файлов и 200 КБ. */
export const WEB_LIMITS = { maxFiles: 20, maxTotalBytes: 200 * 1024 } as const;

export const SourceFileSchema = z
  .strictObject({
    path: z.string().trim().min(1).max(300),
    content: z.string().max(WEB_LIMITS.maxTotalBytes),
  })
  .readonly();
export type SourceFile = z.infer<typeof SourceFileSchema>;

export const SourceFilesSchema = z
  .array(SourceFileSchema)
  .min(1)
  .max(WEB_LIMITS.maxFiles)
  .refine((files) => new Set(files.map((f) => f.path)).size === files.length, {
    error: "duplicate file paths",
  })
  .readonly();
