import { describe, expect, it, vi } from "vitest";

import type { LlmRequest } from "@/modules/ai_auditor";
import { ScanResponseSchema } from "@/shared/contracts/api";
import type { Scanner } from "@/shared/contracts/engines";

import { runScan } from "./scan";

const SECRET = ["sk_live_", "0123456789abcdef"].join("");

describe("runScan", () => {
  it("gives the model masked code only and returns no source code", async () => {
    const scanner: Scanner = {
      engine: "live",
      scan: (files) =>
        Promise.resolve({
          engine: "live",
          scorecard: {
            verdict: "BLOCK",
            counts: { CRITICAL: 1, HIGH: 0, MEDIUM: 0, LOW: 0 },
            reasons: ["One critical finding."],
          },
          findings: [],
          packages: [],
          redactions: [
            { placeholder: "[REDACTED_SECRET_1]", kind: "stripe", file: "a.ts", line: 1 },
          ],
          maskedFiles: files.map((f) => ({
            ...f,
            content: f.content.replace(SECRET, "[REDACTED_SECRET_1]"),
          })),
        }),
    };
    const llm = vi
      .fn<(req: LlmRequest) => Promise<string | undefined>>()
      .mockResolvedValue(undefined);
    const result = await runScan(
      "Pasted code",
      { files: [{ path: "a.ts", content: `const k = "${SECRET}";` }], skipped: 3 },
      { scanner, fetch, llm, report: () => undefined },
    );
    const sent = JSON.stringify(llm.mock.calls);
    expect(sent).toContain("[REDACTED_SECRET_1]");
    expect(sent).not.toContain(SECRET);
    expect(ScanResponseSchema.parse(result)).toMatchObject({
      skippedFiles: 3,
      scannedFiles: ["a.ts"],
    });
    expect(result).not.toHaveProperty("maskedFiles");
  });
});
