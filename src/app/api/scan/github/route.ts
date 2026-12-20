import { fetchRepo, type GithubFailure, parseRepoUrl } from "@/modules/github_ingest";
import { ScanGithubRequestSchema } from "@/shared/contracts/api";

import { aiClientFor, aiReport, githubDeps, rateLimited } from "../../_lib/deps";
import { problem, readJson } from "../../_lib/http";
import { defaultScanner, runScan } from "../../_lib/scan";

export const runtime = "nodejs";
export const maxDuration = 30;

const FAILURE_STATUS: Readonly<Record<GithubFailure, number>> = {
  not_found: 404,
  rate_limited: 503,
  unavailable: 502,
  too_large: 422,
  empty: 422,
};

/** Проверка публичного репозитория. Небезопасный URL — 400 до любого сетевого вызова (AC-7). */
export async function POST(request: Request): Promise<Response> {
  const limited = rateLimited(request, "scan");
  if (limited !== undefined) return limited;
  const body = await readJson(request, ScanGithubRequestSchema);
  if (!body.ok) return body.response;
  const ref = parseRepoUrl(body.data.url);
  if (ref === undefined) return problem(400, "unsafe_url");
  const repo = await fetchRepo(ref, githubDeps());
  if (!repo.ok) return problem(FAILURE_STATUS[repo.reason], `github_${repo.reason}`);
  return Response.json(
    await runScan(`${ref.owner}/${ref.repo}`, repo.source, {
      scanner: defaultScanner,
      fetch,
      llm: aiClientFor(request),
      report: aiReport,
    }),
  );
}
