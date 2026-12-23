/** Зависимости из package.json и requirements*.txt: имя, экосистема, файл, строка, адрес в реестре. */
import type { SourceFile } from "@/shared/contracts/source";

export type Dependency = Readonly<{
  name: string;
  ecosystem: "npm" | "pypi";
  manifest: string;
  line: number;
  registryUrl: string;
}>;

/** Больше этого реестры не спрашиваем: укладываемся в бюджет времени. */
export const MAX_DEPENDENCIES = 60;

const NPM_PART = /^[a-z0-9-~][a-z0-9-._~]{0,213}$/;
const PYPI_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;

/** Имя npm: «name» или «@scope/name». */
function isNpmName(name: string): boolean {
  const parts = name.split("/");
  if (parts.length === 1) return NPM_PART.test(name);
  const [scope = "", pkg = ""] = parts;
  return (
    parts.length === 2 &&
    scope.startsWith("@") &&
    NPM_PART.test(scope.slice(1)) &&
    NPM_PART.test(pkg)
  );
}
const NPM_SECTIONS = [
  "dependencies",
  "devDependencies",
  "optionalDependencies",
  "peerDependencies",
];
/** Версии не из реестра: локальные пути, git, ссылки, алиасы. */
const NOT_REGISTRY = /^(?:file:|link:|workspace:|portal:|git|https?:|npm:|github:)|\//;

export const npmUrl = (name: string): string =>
  `https://registry.npmjs.org/${name.replace("/", "%2F")}`;

/** PEP 503: имена сравниваются в нижнем регистре, а «.», «_» и «-» равны. */
export const pypiUrl = (name: string): string =>
  `https://pypi.org/pypi/${name.toLowerCase().replace(/[-_.]+/g, "-")}/json`;

const baseName = (path: string): string => path.split("/").at(-1) ?? path;

function lineOf(text: string, needle: string): number {
  const index = text.split("\n").findIndex((l) => l.includes(needle));
  return index < 0 ? 1 : index + 1;
}

function fromPackageJson(file: SourceFile): readonly Dependency[] {
  const parsed = ((): unknown => {
    try {
      return JSON.parse(file.content);
    } catch {
      return undefined;
    }
  })();
  if (typeof parsed !== "object" || parsed === null) return [];
  return NPM_SECTIONS.flatMap((section) => {
    const deps: unknown = (parsed as Readonly<Record<string, unknown>>)[section];
    if (typeof deps !== "object" || deps === null) return [];
    return Object.entries(deps as Readonly<Record<string, unknown>>).flatMap(([name, version]) =>
      isNpmName(name) && typeof version === "string" && !NOT_REGISTRY.test(version)
        ? [
            {
              name,
              ecosystem: "npm" as const,
              manifest: file.path,
              line: lineOf(file.content, `"${name}"`),
              registryUrl: npmUrl(name),
            },
          ]
        : [],
    );
  });
}

function fromRequirements(file: SourceFile): readonly Dependency[] {
  return file.content.split("\n").flatMap((raw, index) => {
    const line = raw.replace(/\s#.*$/, "").trim();
    if (line === "" || line.startsWith("#") || line.startsWith("-") || line.includes("://"))
      return [];
    const name = /^[A-Za-z0-9][A-Za-z0-9._-]*/.exec(line)?.[0] ?? "";
    return PYPI_NAME.test(name)
      ? [
          {
            name,
            ecosystem: "pypi" as const,
            manifest: file.path,
            line: index + 1,
            registryUrl: pypiUrl(name),
          },
        ]
      : [];
  });
}

export function dependenciesOf(files: readonly SourceFile[]): readonly Dependency[] {
  const all = files.flatMap((file) => {
    const name = baseName(file.path);
    if (name === "package.json") return fromPackageJson(file);
    return /^requirements[\w.-]*\.txt$/.test(name) ? fromRequirements(file) : [];
  });
  return all.slice(0, MAX_DEPENDENCIES);
}
