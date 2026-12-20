import { describe, expect, it, vi } from "vitest";

import { fetchRepo, type GithubDeps } from "./adapters/github";
import { isSafePath, parseRepoUrl, rawUrl } from "./core/repo-url";

describe("parseRepoUrl (SSRF)", () => {
  it.each([
    "https://github.com/vercel/next.js",
    "https://github.com/a/b/",
    "https://github.com/a/b.git",
  ])("accepts %s", (url) => {
    expect(parseRepoUrl(url)).toBeDefined();
  });

  it.each([
    "http://127.0.0.1:8080",
    "http://169.254.169.254/latest/meta-data",
    "file:///etc/passwd",
    "http://github.com/a/b",
    "https://github.com.evil.test/a/b",
    "https://evil.test/github.com/a/b",
    "https://github.com@evil.test/a/b",
    "https://user:pass@github.com/a/b",
    "https://github.com:8443/a/b",
    "https://github.com/a/..",
    "https://github.com/a/b/../../c",
    "https://github.com/a/b?x=1",
    "https://github.com/a/b#x",
    "https://github.com/a/%2e%2e",
    "https://github.com/a",
    "https://github.com/a/b\nhttps://evil.test",
    "",
  ])("rejects %s", (url) => {
    expect(parseRepoUrl(url)).toBeUndefined();
  });

  it("escapes file paths and refuses traversal", () => {
    expect(rawUrl({ owner: "a", repo: "b" }, "x/[id]/r?.ts")).toBe(
      "https://raw.githubusercontent.com/a/b/HEAD/x/%5Bid%5D/r%3F.ts",
    );
    expect(isSafePath("a/../b")).toBe(false);
    expect(isSafePath("a\\b")).toBe(false);
  });
});

const urlOf = (input: string | URL | Request): string =>
  typeof input === "string" ? input : input instanceof URL ? input.href : input.url;

const ref = { owner: "a", repo: "b" };
const depsWith = (reply: (url: string) => Response, token?: string) => {
  const mock = vi.fn<typeof fetch>((input) => Promise.resolve(reply(urlOf(input))));
  const deps: GithubDeps = { fetch: mock, timeoutMs: 1_000, token };
  return { deps, mock };
};
const tree = (nodes: readonly object[]) => Response.json({ tree: nodes });

describe("fetchRepo", () => {
  it("reads selected files, refuses redirects and keeps the token on api.github.com", async () => {
    const { deps, mock } = depsWith(
      (url) =>
        url.includes("api.github.com")
          ? tree([
              { path: "package.json", type: "blob", size: 2 },
              { path: "src", type: "tree" },
            ])
          : new Response("{}"),
      "token",
    );
    expect(await fetchRepo(ref, deps)).toEqual({
      ok: true,
      source: { files: [{ path: "package.json", content: "{}" }], skipped: 0 },
    });
    for (const [input, init] of mock.mock.calls) {
      expect(init?.redirect).toBe("error");
      const hasToken = new Headers(init?.headers).has("authorization");
      expect(hasToken).toBe(urlOf(input).startsWith("https://api.github.com/"));
    }
  });

  it("drops a file that is larger than the tree said, and reports it", async () => {
    const { deps } = depsWith((url) =>
      url.includes("api.github.com")
        ? tree([
            { path: "a.ts", type: "blob", size: 1 },
            { path: "b.ts", type: "blob", size: 1 },
          ])
        : new Response(url.endsWith("a.ts") ? "x".repeat(5_000) : "y"),
    );
    const result = await fetchRepo(ref, deps);
    expect(result.ok && result.source).toEqual({
      files: [{ path: "b.ts", content: "y" }],
      skipped: 1,
    });
  });

  it.each([
    [404, "not_found"],
    [403, "rate_limited"],
    [500, "unavailable"],
  ])("maps HTTP %i to %s", async (status, reason) => {
    const { deps } = depsWith(() => new Response("{}", { status }));
    expect(await fetchRepo(ref, deps)).toEqual({ ok: false, reason });
  });
});
