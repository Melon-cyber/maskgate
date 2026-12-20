/** Склейка лаборатории с гейтом: трасса атаки + вердикт сканера по исходникам мини-SaaS. */
import { exploitLab } from "@/modules/exploit_lab";
import { scanner } from "@/modules/scanner";
import type { ExploitLab, Scanner } from "@/shared/contracts/engines";
import type { ExploitTrace, LabMode, LabResponse } from "@/shared/contracts/lab";
import type { GateScorecard } from "@/shared/contracts/scan";

export type LabEngines = Readonly<{ lab: ExploitLab; scanner: Scanner; fetch: typeof fetch }>;

export const labEngines = (): LabEngines => ({ lab: exploitLab, scanner, fetch });

const SANDBOX_PATH = /^\/api\/sandbox\/invoices\/([\w-]{1,64})$/;

/** Настоящий обработчик GET /api/sandbox/invoices/[id]; режим — в параметре ?lab=patched. */
export async function handleSandbox(request: Request, lab: ExploitLab): Promise<Response> {
  const url = new URL(request.url);
  const invoiceId = SANDBOX_PATH.exec(url.pathname)?.[1];
  if (invoiceId === undefined) return Response.json({ error: "not_found" }, { status: 404 });
  const mode: LabMode = url.searchParams.get("lab") === "patched" ? "patched" : "vulnerable";
  return lab.handleInvoice(request, invoiceId, mode);
}

/** SHIP — только если патч подтверждён повторной атакой И сканер не нашёл критичного. */
export function labGate(
  stage: "attack" | "verify",
  trace: ExploitTrace | null,
  scan: GateScorecard,
): GateScorecard {
  const proofReason =
    trace === null
      ? "The exploit engine is not connected, so nothing was attacked."
      : stage === "verify" && trace.status !== "PATCH_VERIFIED"
        ? "The patch did not stop the attack."
        : stage === "attack" && trace.status === "EXPLOIT_PROVEN"
          ? "Bob read Alice's invoice."
          : stage === "attack"
            ? "The attack has not been replayed against a patch."
            : null;
  const reasons = [proofReason ?? "The same attack is now refused.", ...scan.reasons];
  return {
    ...scan,
    verdict: proofReason === null && scan.verdict === "SHIP" ? "SHIP" : "BLOCK",
    reasons,
  };
}

export async function runLab(
  stage: "attack" | "verify",
  origin: string,
  engines: LabEngines,
): Promise<LabResponse> {
  const { lab } = engines;
  const deps = { send: (request: Request) => handleSandbox(request, lab), origin };
  const files = stage === "attack" ? lab.scenario.files.vulnerable : lab.scenario.files.patched;
  const [trace, scan] = await Promise.all([
    stage === "attack" ? lab.attack(deps) : lab.verifyPatch(deps),
    engines.scanner.scan(files, { fetch: engines.fetch }),
  ]);
  return {
    engine: lab.engine === "live" && scan.engine === "live" ? "live" : "stub",
    trace,
    patchDiff: lab.scenario.patchDiff,
    gate: labGate(stage, trace, scan.scorecard),
  };
}
