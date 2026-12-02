// The `zyxd` command: check, render and inspect Zyxd drawings without an editor. `bin.ts` runs it.
// With bin.ts, the only files in src/ that use Node or the file system.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { compileWithImports, type CompileResult } from "./compile.js";
import { inspect, problemsOf, type Problem } from "./inspect.js";

export type { Problem } from "./inspect.js";

const USAGE = `Usage:
  zyxd check <file.zyxd> [--json] [--library <folder>]
  zyxd render <file.zyxd> -o <out.svg> [--json] [--library <folder>]
  zyxd inspect <file.zyxd> [--library <folder>]
  zyxd --version

check    prints the problems in a drawing. Exit code 1 when there is an error.
render   writes the drawing as SVG and prints its problems. Exit code 1 when there is an error.
inspect  prints the drawing's shapes, their boxes, connectors and problems as JSON (unstable:
         see "format"). Exit code 1 when there is an error.

--json            print the result as JSON
--library <dir>   also look for imported libraries here, after the drawing's own folder
-o <file>         where render writes the SVG`;

/** Exit codes: 0 no errors (warnings are fine), 1 the drawing has errors, 2 the command could not run. */
const EXIT_OK = 0;
const EXIT_ERRORS = 1;
const EXIT_USAGE = 2;

export interface CheckResult {
  file: string;
  errors: number;
  warnings: number;
  /** Likely layout mistakes (ZoeyNyxx/zyxd#9): never change the exit code. */
  hints: number;
  problems: Problem[];
  /** Only for render. */
  output?: string;
}

interface Args {
  command: string;
  file?: string;
  out?: string;
  library?: string;
  json: boolean;
}

function parseArgs(argv: string[]): Args | string {
  const [command = "", ...rest] = argv;
  const args: Args = { command, json: false };
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (a === "--json") args.json = true;
    else if (a === "-o" || a === "--out") args.out = rest[++i];
    else if (a === "--library") args.library = rest[++i];
    else if (a.startsWith("-")) return `Unknown option: ${a}`;
    else if (args.file === undefined) args.file = a;
    else return `Only one file at a time: ${a}`;
  }
  return args;
}

// The core finds libraries by paths with "/" and no leading slash. Absolute paths keep that form:
// "C:/a/b" on Windows, "home/a/b" for "/home/a/b" elsewhere.
const toCorePath = (p: string) => p.replace(/\\/g, "/").replace(/^\/+/, "");
const fromCorePath = (p: string) => (/^[A-Za-z]:/.test(p) ? p : `/${p}`);

/** Compiles one drawing, with its imports from disk. Throws only when the file can't be read. */
async function compileFile(file: string, library?: string): Promise<{ source: string; result: CompileResult }> {
  const abs = resolve(file);
  const source = readFileSync(abs, "utf8");
  const result = await compileWithImports(
    source,
    (p) => {
      const f = fromCorePath(p);
      return Promise.resolve(existsSync(f) ? readFileSync(f, "utf8") : null);
    },
    {
      path: toCorePath(abs),
      libraryFolder: library === undefined ? undefined : toCorePath(resolve(library)),
    },
  );
  return { source, result };
}

/** Checks (and with `out`, renders) one drawing. Throws only when a file can't be read or written. */
export async function run(file: string, options: { out?: string; library?: string } = {}): Promise<CheckResult> {
  const { source, result } = await compileFile(file, options.library);
  const problems: Problem[] = problemsOf(source, result.diagnostics);
  const out: CheckResult = {
    file,
    errors: problems.filter((p) => p.severity === "error").length,
    warnings: problems.filter((p) => p.severity === "warning").length,
    hints: problems.filter((p) => p.severity === "hint").length,
    problems,
  };
  if (options.out !== undefined) {
    writeFileSync(options.out, result.svg);
    out.output = options.out;
  }
  return out;
}

/** The problems as text, one per line, in the usual `file:line:column` form editors can follow. */
export function formatText(r: CheckResult): string {
  const lines = r.problems.map((p) => `${r.file}:${p.line}:${p.column}: ${p.severity} ${p.code}: ${p.message}`);
  const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  const hints = r.hints > 0 ? `, ${count(r.hints, "hint")}` : "";
  lines.push(`${count(r.errors, "error")}, ${count(r.warnings, "warning")}${hints}${r.output ? `. Wrote ${r.output}` : ""}`);
  return lines.join("\n");
}

function version(): string {
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version: string };
  return pkg.version;
}

/** Runs the command. Returns the exit code. */
export async function main(argv: string[], print = (s: string) => console.log(s), printError = (s: string) => console.error(s)): Promise<number> {
  if (argv[0] === "--version" || argv[0] === "-v") {
    print(version());
    return EXIT_OK;
  }
  if (argv.length === 0 || argv[0] === "help" || argv[0] === "--help" || argv[0] === "-h") {
    print(USAGE);
    return argv.length === 0 ? EXIT_USAGE : EXIT_OK;
  }
  const args = parseArgs(argv);
  const fail = (message: string) => {
    printError(`${message}\n\n${USAGE}`);
    return EXIT_USAGE;
  };
  if (typeof args === "string") return fail(args);
  if (!["check", "render", "inspect"].includes(args.command)) return fail(`Unknown command: ${args.command}`);
  if (args.file === undefined) return fail(`${args.command} needs a .zyxd file`);
  if (args.command === "render" && args.out === undefined) return fail("render needs -o <out.svg>");
  if (args.command !== "render" && args.out !== undefined) return fail(`${args.command} writes no file: use render for -o`);

  if (args.command === "inspect") {
    // Always JSON: it is for scripts and agents (`--json` is accepted and changes nothing).
    try {
      const { source, result } = await compileFile(args.file, args.library);
      const data = inspect(source, result);
      print(JSON.stringify(data, null, 2));
      return data.errors > 0 ? EXIT_ERRORS : EXIT_OK;
    } catch (e) {
      printError(e instanceof Error ? e.message : String(e));
      return EXIT_USAGE;
    }
  }

  let result: CheckResult;
  try {
    result = await run(args.file, { out: args.out, library: args.library });
  } catch (e) {
    printError(e instanceof Error ? e.message : String(e));
    return EXIT_USAGE;
  }
  print(args.json ? JSON.stringify(result, null, 2) : formatText(result));
  return result.errors > 0 ? EXIT_ERRORS : EXIT_OK;
}
