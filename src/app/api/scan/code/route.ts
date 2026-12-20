import { ScanCodeRequestSchema } from "@/shared/contracts/api";

import { aiClientFor, aiReport, rateLimited } from "../../_lib/deps";
import { readJson } from "../../_lib/http";
import { defaultScanner, runScan } from "../../_lib/scan";

export const runtime = "nodejs";
export const maxDuration = 30;

/** Проверка вставленного кода или пресета. Код на сервере не хранится. */
export async function POST(request: Request): Promise<Response> {
  const limited = rateLimited(request, "scan");
  if (limited !== undefined) return limited;
  const body = await readJson(request, ScanCodeRequestSchema);
  if (!body.ok) return body.response;
  return Response.json(
    await runScan(
      "Pasted code",
      { files: body.data.files, skipped: 0 },
      { scanner: defaultScanner, fetch, llm: aiClientFor(request), report: aiReport },
    ),
  );
}
