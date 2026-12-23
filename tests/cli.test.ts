import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { listFiles, readSource } from "@/cli/files";
import { runCli } from "@/cli/scan-command";
import { exploitLab } from "@/modules/exploit_lab";
import { scanner } from "@/modules/scanner";

import { registryFetch } from "./helpers";

async function project(
  files: readonly Readonly<{ path: string; content: string }>[],
): Promise<string> {
  const root = await mkdtemp(path.join(tmpdir(), "maskgate-cli-"));
  for (const file of files) {
    const target = path.join(root, file.path);
    // Путь собран из временной папки теста и фиксированных путей сценария, ввода пользователя здесь нет.
    // eslint-disable-next-line security/detect-non-literal-fs-filename
    await mkdir(path.dirname(target), { recursive: true });
    // eslint-disable-next-line security/detect-non-literal-fs-filename
    await writeFile(target, file.content);
  }
  return root;
}

async function run(args: readonly string[]) {
  const out: string[] = [];
  const code = await runCli(args, {
    listFiles,
    readFile: readSource,
    scanner,
    fetch: registryFetch(),
    out: (text) => out.push(text),
    err: (text) => out.push(text),
  });
  return { code, out: out.join("\n") };
}

describe("AC-8: maskgate scan", () => {
  it("exits 1 with BLOCK on the vulnerable app and never prints the secret", async () => {
    const root = await project(exploitLab.scenario.files.vulnerable);
    const result = await run(["scan", root]);
    expect(result.code).toBe(1);
    expect(result.out).toContain("MaskGate: BLOCK");
    expect(result.out).not.toContain("ZGVtby1vbmx5");
  });

  it("exits 0 with SHIP on the patched app and prints valid JSON", async () => {
    const root = await project(exploitLab.scenario.files.patched);
    const result = await run(["scan", root, "--json"]);
    expect(result.code).toBe(0);
    expect(JSON.parse(result.out)).toMatchObject({ scorecard: { verdict: "SHIP" } });
  });
});
