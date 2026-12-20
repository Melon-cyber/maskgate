import { LabRequestSchema } from "@/shared/contracts/api";

import { rateLimited } from "../../_lib/deps";
import { readJson } from "../../_lib/http";
import { labEngines, runLab } from "../../_lib/lab";

export const runtime = "nodejs";
export const maxDuration = 30;

/** AC-6: та же атака после патча. Сервер ничего не помнит между запросами. */
export async function POST(request: Request): Promise<Response> {
  const limited = rateLimited(request, "lab");
  if (limited !== undefined) return limited;
  const body = await readJson(request, LabRequestSchema);
  if (!body.ok) return body.response;
  return Response.json(await runLab("verify", new URL(request.url).origin, labEngines()));
}
