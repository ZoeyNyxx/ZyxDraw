import { Diagnostics } from "../diagnostics.js";
import { parse } from "../syntax/parser.js";
import { libraryFile, libraryNameProblem } from "../syntax/library-name.js";

/** Reads a file by vault path. Returns null if it does not exist. */
export type ReadFile = (path: string) => Promise<string | null>;

/** Safety limit on how many library files one drawing may pull in. */
export const MAX_LIBRARY_FILES = 100;

/** `a/./b/../c` -> `a/c`. No leading slash. */
export function normalizePath(path: string): string {
  const out: string[] = [];
  for (const part of path.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") out.pop();
    else out.push(part);
  }
  return out.join("/");
}

/** True for a library file (`.zyxdl`), which draws nothing and may be imported. */
export function isLibraryPath(path: string): boolean {
  return path.endsWith(".zyxdl");
}

/**
 * Where an import may point to, in order: the folder of the importing file, then the library
 * folder from the settings. Empty when the library name has a problem (reported by the parser).
 */
export function importCandidates(fromPath: string, name: string, libraryFolder = ""): string[] {
  if (libraryNameProblem(name)) return [];
  const file = libraryFile(name);
  const dir = fromPath.includes("/") ? fromPath.slice(0, fromPath.lastIndexOf("/")) : "";
  const out = [normalizePath(dir ? `${dir}/${file}` : file)];
  const folder = normalizePath(libraryFolder);
  if (folder) {
    const shared = `${folder}/${file}`;
    if (!out.includes(shared)) out.push(shared);
  }
  return out;
}

/** The page that explains how to get a library and where to put it (ZoeyNyxx/zyxd#14). */
export const LIBRARY_HELP = { text: "How to get libraries", url: "https://github.com/ZoeyNyxx/zyxd-library#readme" } as const;

/**
 * Where a library downloaded by hand often ends up instead (ZoeyNyxx/zyxd#14): `speech.zyxdl` at
 * the top of a folder the import looks in, without its `shapes/` folder. Only for dotted names, and
 * only in those folders: nothing else is read.
 */
export function misplacedCandidates(fromPath: string, name: string, libraryFolder = ""): string[] {
  if (libraryNameProblem(name) || !name.includes(".")) return [];
  const file = `${name.slice(name.lastIndexOf(".") + 1)}.zyxdl`;
  const dir = fromPath.includes("/") ? fromPath.slice(0, fromPath.lastIndexOf("/")) : "";
  const folders = [dir, normalizePath(libraryFolder)].filter((f, i, all) => i === 0 || (f !== "" && f !== all[0]));
  return folders.map((f) => normalizePath(f ? `${f}/${file}` : file));
}

/** `shapes/system.zyxdl` -> `shapes/system.zyxd`: where a drawing imported by mistake would be. */
export function drawingPath(libraryPath: string): string {
  return libraryPath.slice(0, -1);
}

/**
 * Loads every library a drawing needs (and the libraries those need), so the rest of the
 * pipeline can run synchronously. The only async step in the core. Cycles are not an error
 * here (each file is read once); `resolve` reports them.
 *
 * When a library is found nowhere, the drawings (`.zyxd`) at the same places are read too, so
 * `resolve` can say "this is a drawing, rename it", and the places a library downloaded by hand
 * often ends up (`misplacedCandidates`), so it can say where to move it.
 */
export async function loadLibraries(source: string, path: string, read: ReadFile, libraryFolder = ""): Promise<Map<string, string>> {
  const libraries = new Map<string, string>();
  const missing = new Set<string>();
  const queue: { from: string; source: string }[] = [{ from: path, source }];

  const tryRead = async (candidate: string): Promise<string | null> => {
    if (libraries.has(candidate)) return libraries.get(candidate)!;
    if (missing.has(candidate)) return null;
    const content = await read(candidate);
    if (content === null) missing.add(candidate);
    else libraries.set(candidate, content);
    return content;
  };

  while (queue.length > 0 && libraries.size < MAX_LIBRARY_FILES) {
    const { from, source: text } = queue.shift()!;
    const tree = parse(text, new Diagnostics());
    for (const s of tree.statements) {
      if (s.kind !== "import" || !s.importPath) continue;
      const candidates = importCandidates(from, s.importPath, libraryFolder);
      let found = false;
      for (const candidate of candidates) {
        if (candidate === path) {
          found = true;
          break;
        }
        const known = libraries.has(candidate);
        const content = await tryRead(candidate);
        if (content === null) continue;
        if (!known) queue.push({ from: candidate, source: content });
        found = true;
        break;
      }
      if (!found) {
        for (const candidate of candidates) await tryRead(drawingPath(candidate));
        for (const candidate of misplacedCandidates(from, s.importPath, libraryFolder)) await tryRead(candidate);
      }
    }
  }
  return libraries;
}
