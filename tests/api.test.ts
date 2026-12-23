import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST as attack } from "@/app/api/lab/attack/route";
import { POST as verifyPatch } from "@/app/api/lab/verify-patch/route";
import { GET as sandbox } from "@/app/api/sandbox/invoices/[id]/route";
import { POST as scanCode } from "@/app/api/scan/code/route";
import { POST as scanGithub } from "@/app/api/scan/github/route";
import { ScanResponseSchema } from "@/shared/contracts/api";
import { LabResponseSchema } from "@/shared/contracts/lab";
import { PRESETS } from "@/shared/presets";

import { geminiReply, post, registryFetch, urlOf } from "./helpers";

vi.mock("server-only", () => ({}));

const registry = registryFetch();
const fetchMock = vi.fn<typeof fetch>((input, init) => {
  const url = urlOf(input);
  if (url.includes("generativelanguage.googleapis.com")) return Promise.resolve(geminiReply("{}"));
  return registry(input, init);
});

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockClear();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const presetFiles = (id: string) => PRESETS.find((p) => p.id === id)?.files ?? [];

describe("/api/scan/code", () => {
  it.each([
    ["vibe-saas", "BLOCK"],
    ["slopsquatted", "BLOCK"],
    ["clean", "SHIP"],
  ])("%s → %s", async (id, verdict) => {
    const response = await scanCode(
      post("/api/scan/code", { files: presetFiles(id) }, `192.0.2.${String(id.length)}`),
    );
    expect(response.status).toBe(200);
    expect(ScanResponseSchema.parse(await response.json()).scorecard.verdict).toBe(verdict);
  });

  it("AC-1: the request to Gemini never contains the raw secret", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    const files = presetFiles("vibe-saas");
    const raw = /"(eyJ[^"]+)"/.exec(files.map((f) => f.content).join("\n"))?.[1] ?? "missing";
    const response = await scanCode(post("/api/scan/code", { files }, "192.0.2.50"));
    const body = ScanResponseSchema.parse(await response.json());
    const geminiCalls = fetchMock.mock.calls.filter(([url]) =>
      urlOf(url).includes("generativelanguage"),
    );
    expect(geminiCalls.length).toBeGreaterThan(0);
    for (const [, init] of geminiCalls) {
      const sent = typeof init?.body === "string" ? init.body : "";
      expect(sent).toContain("[REDACTED_SECRET_1]");
      expect(sent).not.toContain(raw);
    }
    expect(JSON.stringify(body)).not.toContain(raw);
    expect(body.audit.aiMode).toBe("fallback");
  });

  it("AC-4: answers 200 in fallback mode without a key", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const response = await scanCode(
      post("/api/scan/code", { files: presetFiles("vibe-saas") }, "192.0.2.51"),
    );
    expect(response.status).toBe(200);
    expect(ScanResponseSchema.parse(await response.json()).audit.aiMode).toBe("fallback");
  });
});

describe("/api/scan/github (AC-7)", () => {
  it.each([
    "http://127.0.0.1:8080",
    "http://169.254.169.254/latest/meta-data",
    "file:///etc/passwd",
  ])("rejects %s with 400 before any request", async (url) => {
    const response = await scanGithub(post("/api/scan/github", { url }, "192.0.2.60"));
    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("/api/lab (AC-5, AC-6)", () => {
  it("blocks after the attack and ships after the patch is verified", async () => {
    const before = LabResponseSchema.parse(
      await (await attack(post("/api/lab/attack", {}, "192.0.2.70"))).json(),
    );
    expect(before).toMatchObject({
      engine: "live",
      trace: { status: "EXPLOIT_PROVEN" },
      gate: { verdict: "BLOCK" },
    });
    const after = LabResponseSchema.parse(
      await (await verifyPatch(post("/api/lab/verify-patch", {}, "192.0.2.70"))).json(),
    );
    expect(after).toMatchObject({ trace: { status: "PATCH_VERIFIED" }, gate: { verdict: "SHIP" } });
  });

  it("serves the same vulnerable route that curl reproduces", async () => {
    const request = new Request("https://maskgate.test/api/sandbox/invoices/inv_alice_01", {
      headers: { Authorization: "Bearer demo-bob", "x-real-ip": "192.0.2.71" },
    });
    expect((await sandbox(request)).status).toBe(200);
    const patched = new Request(
      "https://maskgate.test/api/sandbox/invoices/inv_alice_01?lab=patched",
      {
        headers: { Authorization: "Bearer demo-bob", "x-real-ip": "192.0.2.71" },
      },
    );
    expect((await sandbox(patched)).status).toBe(403);
  });
});
