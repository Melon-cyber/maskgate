import { LabRequestSchema } from "@/shared/contracts/api";

import { rateLimited } from "../../_lib/deps";
import { readJson } from "../../_lib/http";
import { labEngines, runLab } from "../../_lib/lab";

export const runtime = "nodejs";
export const maxDuration = 30;

/** AC-5: запрос Bob к инвойсу Alice в уязвимом режиме. */
export async function POST(request: Request): Promise<Response> {
  const limited = rateLimited(request, "lab");
  if (limited !== undefined) return limited;
  const body = await readJson(request, LabRequestSchema);
  if (!body.ok) return body.response;
  return Response.json(await runLab("attack", new URL(request.url).origin, labEngines()));
}
