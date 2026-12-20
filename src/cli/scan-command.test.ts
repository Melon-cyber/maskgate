import { describe, expect, it } from "vitest";

import type { Scanner } from "@/shared/contracts/engines";
import type { GateScorecard, ScanReport } from "@/shared/contracts/scan";

import { type CliDeps, runCli } from "./scan-command";

const ship: GateScorecard = {
  verdict: "SHIP",
  counts: { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 },
  reasons: [],
};
const block: GateScorecard = {
  verdict: "BLOCK",
  counts: { CRITICAL: 1, HIGH: 0, MEDIUM: 0, LOW: 0 },
  reasons: ["One critical finding."],
};
const reportWith = (scorecard: GateScorecard): ScanReport => ({
  engine: "live",
  scorecard,
  findings: [],
  packages: [],
  redactions: [],
  maskedFiles: [{ path: "a.ts", content: "masked" }],
});

function setup(scorecard: GateScorecard, files = [{ path: "a.ts", size: 1 }]) {
  const out: string[] = [];
  const scanner: Scanner = { engine: "live", scan: () => Promise.resolve(reportWith(scorecard)) };
  const deps: CliDeps = {
    listFiles: () => Promise.resolve(files),
    readFile: () => Promise.resolve("code"),
    scanner,
    fetch,
    out: (text) => out.push(text),
    err: () => undefined,
  };
  return { deps, out };
}

describe("maskgate scan (AC-8)", () => {
  it("exits 0 on SHIP and 1 on BLOCK", async () => {
    expect(await runCli(["scan", "."], setup(ship).deps)).toBe(0);
    expect(await runCli(["scan", "."], setup(block).deps)).toBe(1);
  });

  it("prints valid JSON without source code", async () => {
    const { deps, out } = setup(block);
    expect(await runCli(["scan", ".", "--json"], deps)).toBe(1);
    expect(JSON.parse(out.join(""))).toMatchObject({ scorecard: { verdict: "BLOCK" } });
    expect(out.join("")).not.toContain("masked");
  });

  it("exits 2 on bad usage, an empty folder or a read error, never 0", async () => {
    expect(await runCli(["scan"], setup(ship).deps)).toBe(2);
    expect(await runCli(["scan", "."], setup(ship, []).deps)).toBe(2);
    const broken = { ...setup(ship).deps, listFiles: () => Promise.reject(new Error("ENOENT")) };
    expect(await runCli(["scan", "x"], broken)).toBe(2);
  });
});
