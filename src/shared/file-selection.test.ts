import { describe, expect, it } from "vitest";

import { selectFiles } from "./file-selection";

const entry = (path: string, size = 10) => ({ path, size });
const limits = { maxFiles: 20, maxTotalBytes: 1_000 };

describe("selectFiles", () => {
  it("puts manifests, env files, SQL and API routes first", () => {
    const { selected } = selectFiles(
      [
        entry("src/ui/button.tsx"),
        entry("src/app/api/a/route.ts"),
        entry("db/1.sql"),
        entry(".env.local"),
        entry("package.json"),
      ],
      limits,
    );
    expect(selected.map((f) => f.path)).toEqual([
      "package.json",
      ".env.local",
      "db/1.sql",
      "src/app/api/a/route.ts",
      "src/ui/button.tsx",
    ]);
  });

  it("ignores dependencies, build output and unsupported files", () => {
    const { selected, skipped } = selectFiles(
      [
        entry("node_modules/x/package.json"),
        entry("dist/a.js"),
        entry("logo.png"),
        entry("a.min.js"),
      ],
      limits,
    );
    expect(selected).toEqual([]);
    expect(skipped).toBe(0);
  });

  it("counts files that did not fit the limits", () => {
    const files = [entry("a.ts", 600), entry("b.ts", 600), entry("c.ts", 300)];
    const { selected, skipped } = selectFiles(files, limits);
    expect(selected.map((f) => f.path)).toEqual(["a.ts", "c.ts"]);
    expect(skipped).toBe(1);
  });
});
