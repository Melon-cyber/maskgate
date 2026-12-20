import { describe, expect, it } from "vitest";

import type { ExploitLab, LabSend, Scanner } from "@/shared/contracts/engines";
import { type ExploitStatus, type ExploitTrace, LabResponseSchema } from "@/shared/contracts/lab";
import type { GateScorecard } from "@/shared/contracts/scan";

import { handleSandbox, labEngines, runLab } from "./lab";

const ORIGIN = "https://maskgate.test";
const counts = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 };
const shipCard: GateScorecard = { verdict: "SHIP", counts, reasons: [] };
const blockCard: GateScorecard = { verdict: "BLOCK", counts, reasons: ["Critical finding."] };

async function traceOf(send: LabSend, query: string, status: ExploitStatus): Promise<ExploitTrace> {
  const url = `${ORIGIN}/api/sandbox/invoices/inv_alice_01${query}`;
  const response = await send(new Request(url));
  return {
    status,
    exchange: {
      request: { method: "GET", url, headers: {} },
      response: { status: response.status, headers: {}, body: await response.text() },
    },
    curl: `curl ${url}`,
    vitestTest: "test",
  };
}

const lab: ExploitLab = {
  engine: "live",
  scenario: { ...labEngines().lab.scenario, patchDiff: "diff" },
  handleInvoice: (_request, id, mode) =>
    Promise.resolve(Response.json({ id }, { status: mode === "patched" ? 403 : 200 })),
  attack: ({ send }) => traceOf(send, "", "EXPLOIT_PROVEN"),
  verifyPatch: ({ send }) => traceOf(send, "?lab=patched", "PATCH_VERIFIED"),
};
const scannerWith = (scorecard: GateScorecard): Scanner => ({
  engine: "live",
  scan: () =>
    Promise.resolve({
      engine: "live",
      scorecard,
      findings: [],
      packages: [],
      redactions: [],
      maskedFiles: [],
    }),
});
const run = (stage: "attack" | "verify", card: GateScorecard) =>
  runLab(stage, ORIGIN, { lab, scanner: scannerWith(card), fetch });

describe("runLab", () => {
  it("blocks after a proven exploit and ships after a verified patch", async () => {
    const attack = LabResponseSchema.parse(await run("attack", shipCard));
    expect(attack.trace?.exchange.response.status).toBe(200);
    expect(attack.gate.verdict).toBe("BLOCK");
    const verify = LabResponseSchema.parse(await run("verify", shipCard));
    expect(verify.trace?.exchange.response.status).toBe(403);
    expect(verify.gate.verdict).toBe("SHIP");
  });

  it("stays on BLOCK while the scanner still sees a problem", async () => {
    expect((await run("verify", blockCard)).gate.verdict).toBe("BLOCK");
  });

  it("claims nothing while the engines are stubs", async () => {
    const stubs: ExploitLab = {
      ...lab,
      engine: "stub",
      attack: () => Promise.resolve(null),
      verifyPatch: () => Promise.resolve(null),
    };
    for (const stage of ["attack", "verify"] as const) {
      const result = await runLab(stage, ORIGIN, {
        lab: stubs,
        scanner: scannerWith(shipCard),
        fetch,
      });
      expect(result).toMatchObject({ engine: "stub", trace: null, gate: { verdict: "BLOCK" } });
    }
  });
});

describe("handleSandbox", () => {
  it("rejects a malformed invoice id", async () => {
    const response = await handleSandbox(new Request(`${ORIGIN}/api/sandbox/invoices/a%2Fb`), lab);
    expect(response.status).toBe(404);
  });
});
