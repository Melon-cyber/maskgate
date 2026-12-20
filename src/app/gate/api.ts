/** Вызовы API из браузера. Ответ проверяется по контракту: неверная форма — ошибка, а не догадка. */
import type { z } from "zod";

import { ApiErrorSchema } from "@/shared/contracts/api";

const MESSAGES: Readonly<Record<string, string>> = {
  unsafe_url: "Use a public repository link like https://github.com/owner/repo.",
  github_not_found: "GitHub has no public repository at this link. Check the owner and name.",
  github_rate_limited: "GitHub is limiting requests right now. Try again later or paste the code.",
  github_unavailable: "GitHub did not answer in time. Try again or paste the code.",
  github_too_large: "This repository is too large to check here. Use the command line tool.",
  github_empty: "There are no supported files to check in this repository.",
  payload_too_large: "The code is over 64 KB. Paste a smaller part.",
  invalid_request: "Add a file name and some code, then check again.",
  too_many_requests: "Too many checks from your address. Try again in ten minutes.",
};

const UNKNOWN = "The check did not finish. Try again.";

export type ApiResult<T> =
  Readonly<{ ok: true; data: T }> | Readonly<{ ok: false; message: string }>;

export async function postJson<S extends z.ZodType>(
  url: string,
  body: unknown,
  schema: S,
): Promise<ApiResult<z.output<S>>> {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const payload: unknown = await response.json();
    if (!response.ok) {
      const error = ApiErrorSchema.safeParse(payload);
      return { ok: false, message: MESSAGES[error.data?.error ?? ""] ?? UNKNOWN };
    }
    const parsed = schema.safeParse(payload);
    return parsed.success ? { ok: true, data: parsed.data } : { ok: false, message: UNKNOWN };
  } catch {
    return { ok: false, message: "No connection to the server. Check your network and try again." };
  }
}
