/** Публичный интерфейс модуля github_ingest (владелец — Claude). Только для серверного кода. */
export {
  fetchRepo,
  type GithubDeps,
  type GithubFailure,
  type GithubOutcome,
} from "./adapters/github";
export { parseRepoUrl, type RepoRef } from "./core/repo-url";
