/**
 * Libraries in the web editor (ZoeyNyxx/zyxd#15): added from the library repo
 * (ZoeyNyxx/zyxd-library) or from a `.zyxdl` file, and kept in the browser (`library-store.ts`).
 * No browser APIs here, so it can be tested in Node: reading the repo goes through `Fetcher`.
 *
 * The editor's library folder is `library/`, and the drawing counts as a file in it
 * (`library/drawing.zyxd`): `import ... from shapes.speech` looks only at
 * `library/shapes/speech.zyxdl`, and a library imports others the same way as in Obsidian.
 */
import { compile, libraryFile, libraryNameProblem, parse, readFrontmatter, Diagnostics } from "../../src/index.js";

/** Where the library repo's files are read from: GitHub's raw files, which any site may read. */
export const REPO = "https://raw.githubusercontent.com/ZoeyNyxx/zyxd-library/main/";
/** The library repo's own limit (its `scripts/check.mjs`). */
export const MAX_BYTES = 200_000;
/** The editor's library folder, and where the drawing counts as being. */
export const FOLDER = "library";
export const DRAWING_PATH = `${FOLDER}/drawing.zyxd`;

/** One library in the repo's `index.json` (format 1). */
export interface IndexEntry {
  name: string;
  description: string;
  version: string;
  license: string;
  zyxd: string;
  file: string;
  imports: string[];
}

/** A library kept in this browser. `file` is its path in the library folder: `shapes/speech.zyxdl`. */
export interface StoredLibrary {
  name: string;
  file: string;
  text: string;
  /** From its frontmatter, if it says. */
  version: string | null;
  /** Added from the library repo, or opened from a file. */
  from: "repo" | "file";
}

/** Reads a URL as text; throws when it can't. */
export type Fetcher = (url: string) => Promise<string>;

/** The libraries the repo offers. Throws with a readable message. */
export async function readIndex(fetchText: Fetcher): Promise<IndexEntry[]> {
  let data: unknown;
  try {
    data = JSON.parse(await fetchText(`${REPO}index.json`));
  } catch (err) {
    throw new Error(`Could not read the list of libraries: ${message(err)}`);
  }
  const d = data as { format?: unknown; libraries?: unknown };
  if (d.format !== 1 || !Array.isArray(d.libraries)) throw new Error("The list of libraries is in a format this editor doesn't know. Reload the page.");
  return (d.libraries as Partial<IndexEntry>[])
    .filter((e) => typeof e.name === "string" && typeof e.file === "string")
    .map((e) => ({
      name: e.name!,
      file: e.file!,
      description: e.description ?? "",
      version: e.version ?? "",
      license: e.license ?? "",
      zyxd: e.zyxd ?? "",
      imports: Array.isArray(e.imports) ? e.imports : [],
    }));
}

/** The library names a text imports, each once. */
export function importsOf(text: string): string[] {
  const names = parse(text, new Diagnostics()).statements.flatMap((s) => (s.kind === "import" && s.importPath ? [s.importPath] : []));
  return [...new Set(names)];
}

/** The libraries a drawing imports that this browser doesn't have. */
export function missingImports(source: string, have: ReadonlyMap<string, StoredLibrary>): string[] {
  return importsOf(source).filter((name) => !libraryNameProblem(name) && !have.has(libraryFile(name)));
}

/** The libraries as the compiler wants them: by path, in the library folder. */
export function libraryFiles(libraries: Iterable<StoredLibrary>): Map<string, string> {
  return new Map([...libraries].map((l) => [`${FOLDER}/${l.file}`, l.text]));
}

/** What adding gives: the libraries to keep, or why nothing was kept. */
export type AddResult = { ok: true; libraries: StoredLibrary[] } | { ok: false; problem: string };

/**
 * Adds `name` from the repo, its newest version, with every library it imports (and those import)
 * that this browser doesn't have yet. A library already kept stays as it is, except `name` itself:
 * adding it again updates it. All or nothing: every file must be in the repo, fit the size limit
 * and compile with no errors.
 */
export async function addFromRepo(
  name: string,
  index: readonly IndexEntry[],
  fetchText: Fetcher,
  have: ReadonlyMap<string, StoredLibrary>,
): Promise<AddResult> {
  const added = new Map<string, StoredLibrary>();
  const queue = [name];
  while (queue.length > 0) {
    const next = queue.shift()!;
    const file = libraryFile(next);
    if (added.has(file) || (next !== name && have.has(file))) continue;
    const entry = index.find((e) => e.name === next);
    if (!entry) {
      return { ok: false, problem: next === name ? `\`${name}\` is not in the library repo.` : `\`${name}\` imports \`${next}\`, which is not in the library repo.` };
    }
    let text: string;
    try {
      text = await fetchText(`${REPO}${entry.file}`);
    } catch (err) {
      return { ok: false, problem: `Could not read \`${next}\`: ${message(err)}` };
    }
    const lib = toStored(next, text, "repo");
    if (typeof lib === "string") return { ok: false, problem: lib };
    added.set(file, lib);
    queue.push(...importsOf(text));
  }
  return checked([...added.values()], have);
}

/**
 * Adds a `.zyxdl` file opened from the computer. Its name is the frontmatter's `name`, or else the
 * file name (`speech.zyxdl` is `speech`). Libraries it imports that this browser doesn't have are
 * added from the repo (`index` is read only then).
 */
export async function addFromFile(
  fileName: string,
  text: string,
  readRepoIndex: () => Promise<IndexEntry[]>,
  fetchText: Fetcher,
  have: ReadonlyMap<string, StoredLibrary>,
): Promise<AddResult> {
  if (!fileName.endsWith(".zyxdl")) return { ok: false, problem: `\`${fileName}\` is not a library: a library file ends in \`.zyxdl\`.` };
  const fm = readFrontmatter(text);
  const fromName = fileName.slice(0, -".zyxdl".length);
  const name = typeof fm?.values.name === "string" && fm.values.name !== "" ? fm.values.name : fromName;
  const lib = toStored(name, text, "file");
  if (typeof lib === "string") return { ok: false, problem: lib };

  const others = new Map(have);
  others.set(lib.file, lib);
  const extra: StoredLibrary[] = [];
  const needed = importsOf(text).filter((n) => !others.has(libraryFile(n)));
  if (needed.length > 0) {
    let index: IndexEntry[];
    try {
      index = await readRepoIndex();
    } catch (err) {
      return { ok: false, problem: `\`${name}\` imports ${needed.map((n) => `\`${n}\``).join(", ")}: ${message(err)}` };
    }
    for (const n of needed) {
      if (others.has(libraryFile(n))) continue;
      const r = await addFromRepo(n, index, fetchText, others);
      if (!r.ok) return { ok: false, problem: `\`${name}\` imports \`${n}\`: ${r.problem}` };
      for (const l of r.libraries) {
        others.set(l.file, l);
        extra.push(l);
      }
    }
  }
  return checked([lib, ...extra], have);
}

/** A library's text as kept, or the reason it can't be. */
function toStored(name: string, text: string, from: StoredLibrary["from"]): StoredLibrary | string {
  const nameProblem = libraryNameProblem(name);
  if (nameProblem) return `\`${name}\` can't be a library name: ${nameProblem}`;
  const size = new TextEncoder().encode(text).length;
  if (size > MAX_BYTES) return `\`${name}\` is ${Math.round(size / 1000)} kB; a library may be up to ${MAX_BYTES / 1000} kB.`;
  const fm = readFrontmatter(text);
  if (from === "repo" && fm?.values.name !== undefined && fm.values.name !== name) return `The file for \`${name}\` says it is \`${String(fm.values.name)}\`.`;
  const version = typeof fm?.values.version === "string" ? fm.values.version : null;
  return { name, file: libraryFile(name), text, version, from };
}

/** Each new library must compile with no errors, next to the ones already kept. */
function checked(added: StoredLibrary[], have: ReadonlyMap<string, StoredLibrary>): AddResult {
  const all = new Map(have);
  for (const l of added) all.set(l.file, l);
  const files = libraryFiles(all.values());
  for (const lib of added) {
    const path = `${FOLDER}/${lib.file}`;
    const errors = compile(lib.text, { path, libraryFolder: FOLDER, libraries: files }).diagnostics.filter((d) => d.severity === "error");
    if (errors.length > 0) {
      const line = lib.text.slice(0, errors[0].range.start).split("\n").length;
      const more = errors.length > 1 ? ` (and ${errors.length - 1} more)` : "";
      return { ok: false, problem: `\`${lib.name}\` has errors, so it was not added. Line ${line}: ${errors[0].message}${more}` };
    }
  }
  return { ok: true, libraries: added };
}

/** The first number of a version: `2.1.0` is 2. */
export function majorOf(version: string | null): number | null {
  const m = version ? /^(\d+)\./.exec(version) : null;
  return m ? Number(m[1]) : null;
}

function message(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
