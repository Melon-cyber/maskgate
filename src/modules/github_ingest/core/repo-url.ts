/**
 * Защита от SSRF (AC-7): из ввода берём только owner и repo, а адреса запросов строим сами.
 * Ввод пользователя никогда не становится хостом, портом или схемой.
 */
export type RepoRef = Readonly<{ owner: string; repo: string }>;

const PREFIX = "https://github.com/";
const OWNER = /^[a-z\d][a-z\d-]{0,38}$/i;
const REPO = /^[\w.-]{1,100}$/;

export function parseRepoUrl(input: string): RepoRef | undefined {
  const url = input.trim();
  if (!url.startsWith(PREFIX)) return undefined;
  const parts = url.slice(PREFIX.length).replace(/\/$/, "").split("/");
  const owner = parts[0] ?? "";
  const repo = (parts[1] ?? "").replace(/\.git$/, "");
  if (parts.length !== 2 || !OWNER.test(owner) || !REPO.test(repo)) return undefined;
  return /^\.+$/.test(repo) ? undefined : { owner, repo };
}

const segment = (value: string): string => encodeURIComponent(value);

export const treeUrl = (ref: RepoRef): string =>
  `https://api.github.com/repos/${segment(ref.owner)}/${segment(ref.repo)}/git/trees/HEAD?recursive=1`;

export const rawUrl = (ref: RepoRef, path: string): string =>
  `https://raw.githubusercontent.com/${segment(ref.owner)}/${segment(ref.repo)}/HEAD/${path
    .split("/")
    .map(segment)
    .join("/")}`;

/** Путь из дерева GitHub без «..», пустых частей и обратных слэшей. */
export const isSafePath = (path: string): boolean =>
  path.length <= 300 &&
  !path.includes("\\") &&
  path.split("/").every((part) => part !== "" && part !== "." && part !== "..");
