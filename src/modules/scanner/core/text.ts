/** Мелкие чистые помощники для работы с текстом файлов. */

/** Номер строки (с единицы) для смещения в тексте. */
export const lineAt = (text: string, offset: number): number =>
  text.slice(0, offset).split("\n").length;

/** Строка целиком, обрезанная для показа в находке. */
export function lineText(text: string, line: number): string {
  const value = (text.split("\n")[line - 1] ?? "").trim();
  return value.length > 200 ? `${value.slice(0, 197)}...` : value;
}

export const isSqlFile = (path: string): boolean => path.toLowerCase().endsWith(".sql");
export const isCodeFile = (path: string): boolean => /\.(?:[cm]?[jt]sx?|py)$/i.test(path);
