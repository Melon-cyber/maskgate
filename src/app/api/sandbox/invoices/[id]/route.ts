import { exploitLab } from "@/modules/exploit_lab";

import { rateLimited } from "../../../_lib/deps";
import { handleSandbox } from "../../../_lib/lab";

export const runtime = "nodejs";

/** Роут мини-SaaS VibeInvoices с вымышленными данными: намеренно уязвим без ?lab=patched. */
export function GET(request: Request): Promise<Response> {
  return Promise.resolve(rateLimited(request, "lab") ?? handleSandbox(request, exploitLab));
}
