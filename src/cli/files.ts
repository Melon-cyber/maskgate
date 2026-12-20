/** Обход папки проекта. Символические ссылки не открываем: они могут вести за пределы папки. */
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";

import { type FileEntry, isSkippedDir } from "@/shared/file-selection";

/* eslint-disable security/detect-non-literal-fs-filename -- CLI читает папку, которую назвал сам пользователь */
export async function listFiles(root: string): Promise<readonly FileEntry[]> {
  const walk = async (relative: string): Promise<readonly FileEntry[]> => {
    const entries = await readdir(path.join(root, relative), { withFileTypes: true });
    const nested = await Promise.all(
      entries.map(async (entry): Promise<readonly FileEntry[]> => {
        const child = relative === "" ? entry.name : `${relative}/${entry.name}`;
        if (entry.isDirectory()) return isSkippedDir(entry.name) ? [] : walk(child);
        if (!entry.isFile()) return [];
        return [{ path: child, size: (await stat(path.join(root, child))).size }];
      }),
    );
    return nested.flat();
  };
  return walk("");
}

export const readSource = (root: string, file: string): Promise<string> =>
  readFile(path.join(root, file), "utf8");
