/**
 * Чтение публичного репозитория. Хосты заданы в core/repo-url, редиректы запрещены,
 * каждый ответ читается с лимитом байтов, на всё — общий таймаут.
 */
import { z } from "zod";

import { WEB_LIMITS } from "@/shared/contracts/source";
import { byteLength, type IngestedSource, selectFiles } from "@/shared/file-selection";
import { readLimitedText } from "@/shared/read-limited";

import { isSafePath, rawUrl, type RepoRef, treeUrl } from "../core/repo-url";

const MAX_TREE_BYTES = 5 * 1024 * 1024;

export type GithubDeps = Readonly<{
  fetch: typeof fetch;
  timeoutMs: number;
  token: string | undefined;
}>;

export type GithubFailure = "not_found" | "rate_limited" | "unavailable" | "too_large" | "empty";
export type GithubOutcome =
  Readonly<{ ok: true; source: IngestedSource }> | Readonly<{ ok: false; reason: GithubFailure }>;

const TreeSchema = z.object({
  tree: z.array(z.object({ path: z.string(), type: z.string(), size: z.number().optional() })),
});

const fail = (reason: GithubFailure): GithubOutcome => ({ ok: false, reason });

function failureOf(status: number): GithubFailure {
  if (status === 403 || status === 429) return "rate_limited";
  return status === 404 || status === 409 ? "not_found" : "unavailable";
}

export async function fetchRepo(ref: RepoRef, deps: GithubDeps): Promise<GithubOutcome> {
  const signal = AbortSignal.timeout(deps.timeoutMs);
  try {
    const response = await deps.fetch(treeUrl(ref), {
      redirect: "error",
      signal,
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "maskgate",
        // Токен уходит только на api.github.com.
        ...(deps.token === undefined ? {} : { Authorization: `Bearer ${deps.token}` }),
      },
    });
    if (!response.ok) return fail(failureOf(response.status));
    const raw = await readLimitedText(response.body, MAX_TREE_BYTES);
    if (raw === null) return fail("too_large");
    const tree = TreeSchema.safeParse(JSON.parse(raw));
    if (!tree.success) return fail("unavailable");

    const entries = tree.data.tree.flatMap((node) =>
      node.type === "blob" && isSafePath(node.path)
        ? [{ path: node.path, size: node.size ?? 0 }]
        : [],
    );
    const { selected, skipped } = selectFiles(entries, WEB_LIMITS);
    const loaded = await Promise.all(
      selected.map(async (entry) => {
        const file = await deps.fetch(rawUrl(ref, entry.path), { redirect: "error", signal });
        // +1 КБ: размер из дерева точный, но содержимое HEAD могло обновиться между запросами.
        const content = file.ok ? await readLimitedText(file.body, entry.size + 1024) : null;
        return content === null ? [] : [{ path: entry.path, content }];
      }),
    );
    const files = loaded.flat();
    if (files.length === 0) return fail("empty");
    const total = files.reduce((sum, f) => sum + byteLength(f.content), 0);
    if (total > WEB_LIMITS.maxTotalBytes + WEB_LIMITS.maxFiles * 1024) return fail("too_large");
    return {
      ok: true,
      source: { files, skipped: skipped + selected.length - files.length },
    };
  } catch {
    return fail("unavailable");
  }
}
