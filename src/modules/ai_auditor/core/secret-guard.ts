/**
 * Последний рубеж перед LLM: похож ли исходящий текст на содержащий секрет.
 * Маскирует сканер; эта проверка от него не зависит. Ложное срабатывание безопасно: ответит fallback.
 */
const SECRET_SHAPES: readonly RegExp[] = [
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bASIA[0-9A-Z]{16}\b/,
  /\bAIza[\w-]{30,}/,
  /\b(?:sk|rk)_(?:live|test)_[0-9A-Za-z]{10,}/,
  /\bsk-[\w-]{20,}/,
  /\bgh[pousr]_[0-9A-Za-z]{20,}/,
  /\bgithub_pat_\w{20,}/,
  /\bxox[abprs]-[\w-]{10,}/,
  /\bsb_secret_[\w-]{10,}/,
  /\beyJ[\w-]{10,}\.[\w-]{10,}/,
  /-----BEGIN [A-Z ]{0,30}PRIVATE KEY-----/,
  /\b[a-z][a-z0-9+]{1,20}:\/\/[^\s:@/]{1,100}:(?!\[REDACTED)[^\s:@/]{1,200}@/i,
  /(?:secret|password|passwd|api_?key|token|service_role)\w{0,30}["']?\s{0,5}[:=]\s{0,5}["'](?!\[REDACTED)[^"'\s]{12,}["']/i,
];

export const looksLikeSecret = (text: string): boolean =>
  SECRET_SHAPES.some((shape) => shape.test(text));
