/**
 * Doc comments (ZoeyNyxx/zyxd#13): `##` lines directly above a custom shape's definition, for the
 * people and editors that use it:
 *
 *   ## A rounded bubble with a pointed tail.
 *   ## @hint Set tip-x and tip-y to aim the tail.
 *   ## @param tip-x Where the tip is, from the middle of the bubble.
 *   say is shape(label, tip-x=-50, tip-y=60):
 *
 * They are still comments: older Zyxd reads the file fine, and nothing here changes a drawing.
 * Plain `#` comments stay ordinary comments.
 */
import { Code, type Diagnostics } from "../diagnostics.js";
import { closest } from "../suggest.js";
import type { SourceRange, Statement } from "./ast.js";

/** The tags Zyxd knows. Other `@` words are left alone. */
export const DOC_TAGS = ["hint", "section", "name", "tags", "param"] as const;

export interface DocComment {
  /** From the first `##` line to the end of the last one. */
  range: SourceRange;
  /** The lines without a tag, before the first tag. An empty `##` line starts a new paragraph (`\n`). */
  description: string;
  /** `@hint`: shown while one of its uses is selected. */
  hint?: string;
  /** `@section`: the group it belongs to in a list of shapes. */
  section?: string;
  /** `@name`: the name to show people, instead of the name in the text. */
  name?: string;
  /** `@tags a, b`: words to find it by. */
  tags?: string[];
  /** `@param <name> <text>`: a help line per parameter. */
  params: Record<string, string>;
}

type Single = "hint" | "section" | "name";

/** Reads the doc comment above each top-level custom shape definition and sets `stmt.doc`. */
export function attachDocComments(source: string, statements: Statement[], diags: Diagnostics): void {
  for (const stmt of statements) {
    if (stmt.kind !== "shapeDef" || stmt.indent !== 0) continue;
    const lines = linesAbove(source, stmt.range.start);
    if (lines.length > 0) stmt.doc = readDoc(lines, parameters(stmt), diags);
  }
}

interface DocLine {
  /** Offset of the text after `##` (and one space). */
  start: number;
  text: string;
  end: number;
}

/** The `##` lines right above the line at `offset`, top to bottom. A blank line or other text ends them. */
function linesAbove(source: string, offset: number): DocLine[] {
  const out: DocLine[] = [];
  let lineStart = source.lastIndexOf("\n", offset - 1) + 1;
  while (lineStart > 0) {
    const prevEnd = lineStart - 1;
    const prevStart = source.lastIndexOf("\n", prevEnd - 1) + 1;
    const raw = source.slice(prevStart, prevEnd).replace(/\r$/, "");
    const m = /^([ \t]*##)( ?)(.*)$/.exec(raw);
    if (!m) break;
    const start = prevStart + m[1].length + m[2].length;
    out.unshift({ start, text: m[3], end: start + m[3].length });
    lineStart = prevStart;
  }
  return out;
}

/** The names a definition takes: `shape(label, width=10)` is `label`, `width`. */
function parameters(stmt: Statement): string[] {
  const names: string[] = [];
  for (const item of stmt.args) if (item.length === 1 && item[0].kind === "ident") names.push(String(item[0].value));
  for (const a of stmt.attrs) names.push(a.name);
  return names;
}

function readDoc(lines: DocLine[], params: string[], diags: Diagnostics): DocComment {
  const doc: DocComment = { range: { start: lines[0].start, end: lines[lines.length - 1].end }, description: "", params: {} };
  const description: string[] = [];
  const toDescription = { add: (text: string) => void description.push(text) };
  /** Where untagged lines go: the description, or the text of the tag above. */
  let current: { add: (text: string) => void } = toDescription;

  for (const line of lines) {
    const text = line.text.trim();
    if (text === "") {
      // An empty `##` line: a new paragraph of the description, and the end of a tag's text.
      if (description.length > 0 && description[description.length - 1] !== "\n") description.push("\n");
      current = toDescription;
      continue;
    }
    const tag = /^@([A-Za-z_][\w-]*)\s*(.*)$/.exec(text);
    if (!tag) {
      current.add(text);
      continue;
    }
    const at = line.start + line.text.indexOf("@");
    const tagRange = { start: at, end: at + 1 + tag[1].length };
    const name = tag[1];
    const rest = tag[2].trim();
    if (!(DOC_TAGS as readonly string[]).includes(name)) {
      const near = closest(name, DOC_TAGS);
      if (near) diags.warning(Code.DocComment, `Unknown doc comment tag \`@${name}\``, tagRange, { wrong: `@${name}`, text: `@${near}` });
      current = { add: () => {} };
      continue;
    }

    if (name === "param") {
      const p = /^([A-Za-z_][\w-]*)\s*(.*)$/.exec(rest);
      if (!p) {
        diags.warning(Code.DocComment, "`@param` needs a parameter name and its text: `## @param label The words to show`", tagRange);
        current = { add: () => {} };
        continue;
      }
      const pname = p[1];
      const nameStart = line.start + line.text.indexOf(pname, line.text.indexOf("@param") + 6);
      const nameRange = { start: nameStart, end: nameStart + pname.length };
      if (!params.includes(pname)) {
        const near = closest(pname, params);
        const list = params.map((x) => `\`${x}\``).join(", ") || "none";
        diags.warning(Code.DocComment, `\`${pname}\` is not a parameter of this shape (parameters: ${list})`, nameRange, near ? { wrong: pname, text: near } : null);
        current = { add: () => {} };
        continue;
      }
      if (pname in doc.params) {
        diags.warning(Code.DocComment, `\`@param ${pname}\` is written twice: this one is ignored`, tagRange);
        current = { add: () => {} };
        continue;
      }
      doc.params[pname] = p[2].trim();
      current = { add: (t) => (doc.params[pname] = join(doc.params[pname], t)) };
      if (p[2].trim() === "") diags.warning(Code.DocComment, `\`@param ${pname}\` has no text`, tagRange);
      continue;
    }

    const key = name as Single | "tags";
    if (doc[key] !== undefined) {
      diags.warning(Code.DocComment, `\`@${name}\` is written twice: this one is ignored`, tagRange);
      current = { add: () => {} };
      continue;
    }
    if (rest === "") diags.warning(Code.DocComment, `\`@${name}\` has no text`, tagRange);
    if (key === "tags") {
      doc.tags = splitTags(rest);
      current = { add: (t) => doc.tags!.push(...splitTags(t)) };
    } else {
      doc[key] = rest;
      current = { add: (t) => (doc[key] = join(doc[key], t)) };
    }
  }

  doc.description = description
    .join(" ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n$/, "");
  return doc;
}

function join(a: string | undefined, b: string): string {
  return a ? `${a} ${b}` : b;
}

function splitTags(text: string): string[] {
  return text
    .split(",")
    .map((t) => t.trim())
    .filter((t) => t !== "");
}
