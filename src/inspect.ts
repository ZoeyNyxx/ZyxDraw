/**
 * A drawing's structure as data (ZoeyNyxx/zyxd#8): names, types, boxes, connectors and problems,
 * built from the laid-out scene. After a person drags shapes around, an AI reads this to know
 * where things are now, without parsing SVG. `zyxd inspect` prints it as JSON.
 *
 * Unstable until `format` is `zyxd-inspect/1`: fields can change in any 0.x release.
 */
import type { CompileResult } from "./compile.js";
import type { Diagnostic } from "./diagnostics.js";
import { drawingBoxes, lineEnds } from "./bounds.js";
import { isHiddenInDrawing, layerOf } from "./edit/visibility.js";
import type { Shape } from "./resolve/resolve.js";

export const INSPECT_FORMAT = "zyxd-inspect/0";

/** A problem with 1-based positions, as `zyxd check --json` prints it. */
export interface Problem {
  severity: Diagnostic["severity"];
  code: string;
  message: string;
  /** 1-based. */
  line: number;
  /** 1-based. */
  column: number;
  endLine: number;
  endColumn: number;
  /** "Did you mean" (ZoeyNyxx/zyxd#7): the name to write, and where the misspelled one is (1-based). */
  suggestion?: { text: string; line: number; column: number; endLine: number; endColumn: number };
  /** A page that explains the fix (ZoeyNyxx/zyxd#14), such as how to get a library. */
  help?: { text: string; url: string };
}

/** A box in drawing coordinates (the canvas's own numbers, as written in the text). */
export interface InspectBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface InspectShape {
  /** The name written in the text, or null for an unnamed shape. */
  name: string | null;
  /** Unique: `server.box` inside groups, `rect#3` for an unnamed shape. Other entries refer to shapes by this. */
  path: string;
  /** The built-in type: `rect`, `circle`, `text`, `line`, `group`, ... (a custom shape's use is a `group`). */
  type: string;
  /** For a use of a custom shape: the custom shape's name (`service`). Its parts are not listed. */
  uses?: string;
  /** Text values given to a custom shape (`label="API"`). */
  args?: Record<string, string>;
  /** The words of a text, or a line's label. */
  text?: string;
  /** The line of the text it is written on (1-based). */
  line: number;
  /** Where it is drawn: its own box, or the box around it when it or a group around it is rotated or scaled. */
  box: InspectBox;
  /** The group or layer it is in, by path, or null at the top level. */
  parent: string | null;
  /** The layer it is in, by path, or null. */
  layer: string | null;
  /** Hidden with `display=none`, itself or a group around it. */
  hidden: boolean;
}

export interface InspectConnector {
  path: string;
  name: string | null;
  /** The shapes it joins, as written (`from=api`), or null for a free end. */
  from: string | null;
  to: string | null;
  label?: string;
  /** Its two ends in drawing coordinates. */
  start: { x: number; y: number };
  end: { x: number; y: number };
  line: number;
}

export interface InspectResult {
  format: typeof INSPECT_FORMAT;
  /** The frontmatter's values (ZoeyNyxx/zyxd#12), such as `title` or `version`, or null when the file has none. */
  frontmatter: Record<string, string | string[]> | null;
  frame: { x: number; y: number; width: number; height: number; infinite: boolean };
  /** Every shape, in drawing order (back to front), groups before what they hold. */
  shapes: InspectShape[];
  /** Lines with `from` or `to`: also in `shapes`, here with what they join. */
  connectors: InspectConnector[];
  problems: Problem[];
  errors: number;
  warnings: number;
  /** Likely layout mistakes (ZoeyNyxx/zyxd#9). */
  hints: number;
}

/** 1-based line and column of a position in the text. */
export function lineColumn(text: string, pos: number): { line: number; column: number } {
  const before = text.slice(0, pos);
  const line = before.split("\n").length;
  return { line, column: pos - before.lastIndexOf("\n") };
}

/** Problems with 1-based positions, for `check --json` and `inspect`. */
export function problemsOf(source: string, diagnostics: readonly Diagnostic[]): Problem[] {
  return diagnostics.map((d) => {
    const start = lineColumn(source, d.range.start);
    const end = lineColumn(source, d.range.end);
    const problem: Problem = { severity: d.severity, code: d.code, message: d.message, ...start, endLine: end.line, endColumn: end.column };
    if (d.suggestion) {
      const from = lineColumn(source, d.suggestion.range.start);
      const to = lineColumn(source, d.suggestion.range.end);
      problem.suggestion = { text: d.suggestion.text, ...from, endLine: to.line, endColumn: to.column };
    }
    if (d.help) problem.help = { ...d.help };
    return problem;
  });
}

/**
 * The problems as text (ZoeyNyxx/zyxd#11): one line per problem in the usual `file:line:column`
 * form, `file:3:8: error ZYX112: message`, then a count line such as `1 error, 0 warnings, 2 hints`
 * (hints only when there are some). `zyxd check` prints it, and an editor's "Copy problems" copies
 * it, so a person can paste the same text to an AI. `file` is the name to show, as given.
 */
export function formatProblems(file: string, problems: readonly Problem[]): string {
  const lines = problems.map((p) => `${file}:${p.line}:${p.column}: ${p.severity} ${p.code}: ${p.message}`);
  const count = (severity: Problem["severity"]) => problems.filter((p) => p.severity === severity).length;
  const words = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  const hints = count("hint");
  lines.push(`${words(count("error"), "error")}, ${words(count("warning"), "warning")}${hints > 0 ? `, ${words(hints, "hint")}` : ""}`);
  return lines.join("\n");
}

/** Rounds to 2 decimals, so the JSON stays short and the same for the same drawing. */
const r2 = (n: number) => Math.round(n * 100) / 100 || 0;

/** The drawing's structure. `source` is the text that was compiled into `result`. */
export function inspect(source: string, result: CompileResult): InspectResult {
  const { scene } = result;
  const line = (s: Shape) => lineColumn(source, s.source.range.start).line;
  const shapes: InspectShape[] = [];
  const connectors: InspectConnector[] = [];

  const { box: boxOf, point } = drawingBoxes(scene);

  const visit = (s: Shape) => {
    const b = boxOf(s);
    if (b) {
      const entry: InspectShape = {
        name: s.name ?? null,
        path: s.path,
        type: s.type,
        line: line(s),
        box: { x: r2(b.x), y: r2(b.y), width: r2(b.w), height: r2(b.h) },
        parent: s.parent?.path ?? null,
        layer: s.layer ? null : (layerOf(s)?.path ?? null),
        hidden: isHiddenInDrawing(s),
      };
      if (s.instanceOf) {
        entry.uses = s.instanceOf;
        const args: Record<string, string> = {};
        for (const a of s.source.attrs) if (a.values.length === 1 && a.values[0].kind === "string") args[a.name] = a.values[0].value;
        if (Object.keys(args).length > 0) entry.args = args;
      }
      const label = s.attrs.get("label");
      if (s.text !== undefined) entry.text = s.text;
      else if (label && label.value.t === "str") entry.text = label.value.v;
      shapes.push(entry);

      const from = s.attrs.get("from");
      const to = s.attrs.get("to");
      const ends = s.type === "line" && (from || to) ? lineEnds(scene, s, point) : null;
      if (ends) {
        const [start, end] = ends;
        connectors.push({
          path: s.path,
          name: s.name ?? null,
          from: from && from.value.t === "ref" ? from.value.path : null,
          to: to && to.value.t === "ref" ? to.value.path : null,
          ...(entry.text !== undefined ? { label: entry.text } : {}),
          start: { x: r2(start.x), y: r2(start.y) },
          end: { x: r2(end.x), y: r2(end.y) },
          line: entry.line,
        });
      }
    }
    // The parts of a custom shape are its own business: only the use is listed (as for editing).
    if (!s.instanceOf) s.children.forEach(visit);
  };
  scene.roots.forEach(visit);

  const problems = problemsOf(source, result.diagnostics);
  const f = scene.frame;
  return {
    format: INSPECT_FORMAT,
    frontmatter: result.frontmatter ?? null,
    frame: { x: r2(f.x ?? 0), y: r2(f.y ?? 0), width: r2(f.width), height: r2(f.height), infinite: f.infinite ?? false },
    shapes,
    connectors,
    problems,
    errors: problems.filter((p) => p.severity === "error").length,
    warnings: problems.filter((p) => p.severity === "warning").length,
    hints: problems.filter((p) => p.severity === "hint").length,
  };
}

