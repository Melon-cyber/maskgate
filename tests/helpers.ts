/** Общие помощники сценарных тестов: подменённые реестры и Gemini, без живой сети. */
import { vi } from "vitest";

export const urlOf = (input: string | URL | Request): string =>
  typeof input === "string" ? input : input instanceof URL ? input.href : input.url;

/** Реестр, где «существуют» все пакеты, кроме имён с суффиксом -999. */
export function registryFetch(options: Readonly<{ offline?: readonly string[] }> = {}) {
  return vi.fn<typeof fetch>((input) => {
    const url = urlOf(input);
    if (options.offline?.some((host) => url.includes(host)) === true) {
      return Promise.reject(new TypeError("fetch failed"));
    }
    if (url.startsWith("https://registry.npmjs.org/") || url.startsWith("https://pypi.org/")) {
      return Promise.resolve(new Response(null, { status: url.includes("-999") ? 404 : 200 }));
    }
    return Promise.reject(new Error(`unexpected request to ${url}`));
  });
}

export const geminiReply = (text: string): Response =>
  Response.json({ candidates: [{ content: { parts: [{ text }] } }] });

export const post = (path: string, body: unknown, ip = "198.51.100.1"): Request =>
  new Request(`https://maskgate.test${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-real-ip": ip },
    body: JSON.stringify(body),
  });
