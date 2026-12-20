import { describe, expect, it } from "vitest";

import { PRESETS } from "../presets";
import { ExploitTraceSchema } from "./lab";
import { GateScorecardSchema, ScanReportSchema } from "./scan";
import { SourceFilesSchema } from "./source";

const counts = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 };
const trace = (status: string, httpStatus: number) => ({
  status,
  exchange: {
    request: { method: "GET", url: "https://maskgate.test/api", headers: {} },
    response: { status: httpStatus, headers: {}, body: "{}" },
  },
  curl: "curl",
  vitestTest: "test",
});

describe("contracts", () => {
  it("never lets SHIP coexist with a critical finding", () => {
    const card = { verdict: "SHIP", counts: { ...counts, CRITICAL: 1 }, reasons: [] };
    expect(GateScorecardSchema.safeParse(card).success).toBe(false);
  });

  it("never lets a stub engine SHIP", () => {
    const report = {
      engine: "stub",
      scorecard: { verdict: "SHIP", counts, reasons: [] },
      findings: [],
      packages: [],
      redactions: [],
      maskedFiles: [],
    };
    expect(ScanReportSchema.safeParse(report).success).toBe(false);
    expect(ScanReportSchema.safeParse({ ...report, engine: "live" }).success).toBe(true);
  });

  it("ties the exploit status to the real HTTP status", () => {
    expect(ExploitTraceSchema.safeParse(trace("EXPLOIT_PROVEN", 200)).success).toBe(true);
    expect(ExploitTraceSchema.safeParse(trace("EXPLOIT_PROVEN", 403)).success).toBe(false);
    expect(ExploitTraceSchema.safeParse(trace("PATCH_VERIFIED", 403)).success).toBe(true);
    expect(ExploitTraceSchema.safeParse(trace("PATCH_VERIFIED", 200)).success).toBe(false);
  });

  it("accepts every preset as a scan request", () => {
    for (const preset of PRESETS)
      expect(SourceFilesSchema.safeParse(preset.files).success).toBe(true);
  });
});
