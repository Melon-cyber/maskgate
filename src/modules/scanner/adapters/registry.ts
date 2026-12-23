/**
 * Живая проверка пакетов (AC-2): HEAD к registry.npmjs.org и pypi.org. Адреса строит core/manifests,
 * редиректы запрещены, общий срок на все запросы. Нет ответа — UNVERIFIED_NETWORK, а не CRITICAL.
 */
import type { PackageCheck } from "@/shared/contracts/finding";

import type { Dependency } from "../core/manifests";

const CONCURRENCY = 8;

export type RegistryDeps = Readonly<{ fetch: typeof fetch; timeoutMs: number }>;

async function checkOne(
  dep: Dependency,
  deps: RegistryDeps,
  signal: AbortSignal,
): Promise<PackageCheck> {
  const base = {
    name: dep.name,
    ecosystem: dep.ecosystem,
    manifest: dep.manifest,
    registryUrl: dep.registryUrl,
  };
  try {
    const response = await deps.fetch(dep.registryUrl, {
      method: "HEAD",
      redirect: "error",
      signal,
      headers: { "User-Agent": "maskgate" },
    });
    const status =
      response.status === 200
        ? "VERIFIED"
        : response.status === 404
          ? "SLOPSQUATTING_RISK"
          : "UNVERIFIED_NETWORK";
    return { ...base, status, httpStatus: response.status };
  } catch {
    return { ...base, status: "UNVERIFIED_NETWORK", httpStatus: null };
  }
}

/** Результаты в том же порядке, что и зависимости. */
export async function checkPackages(
  list: readonly Dependency[],
  deps: RegistryDeps,
): Promise<readonly PackageCheck[]> {
  const signal = AbortSignal.timeout(deps.timeoutMs);
  const batches = Array.from({ length: Math.ceil(list.length / CONCURRENCY) }, (_, i) =>
    list.slice(i * CONCURRENCY, (i + 1) * CONCURRENCY),
  );
  return batches.reduce<Promise<readonly PackageCheck[]>>(
    async (done, batch) => [
      ...(await done),
      ...(await Promise.all(batch.map((dep) => checkOne(dep, deps, signal)))),
    ],
    Promise.resolve([]),
  );
}
