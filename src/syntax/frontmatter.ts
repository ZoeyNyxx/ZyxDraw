/**
 * Frontmatter (ZoeyNyxx/zyxd#12): an optional block at the very top of a drawing or library that
 * says what the file is, as in Markdown:
 *
 *   ---
 *   name: shapes.speech
 *   version: 1.2.0
 *   zyxd: 0.6
 *   ---
 *
 * The compiler skips the block (line numbers stay as they are) and reads a small part of YAML:
 * `key: value`, quoted text, lists as `[a, b]` or as `- item` lines, and `#` comments. Unknown
 * keys are allowed and ignored. Nothing here changes what is drawn.
 */
import { Code, type Diagnostics } from "../diagnostics.js";
import { closest } from "../suggest.js";
import { VERSION } from "../version.js";
import type { SourceRange } from "./ast.js";

/** The keys Zyxd knows. Any other key is allowed and ignored. */
export const FRONTMATTER_KEYS = ["name", "version", "description", "author", "license", "tags", "zyxd", "title"] as const;

/** Keys that take a list. The others take one value. */
const LIST_KEYS = new Set<string>(["tags"]);

export type FrontmatterValue = string | string[];

export interface FrontmatterEntry {
  key: string;
  keyRange: SourceRange;
  value: FrontmatterValue;
  /** The value as written, on the key's line or on its `- item` lines. Empty at the end of the key's line when there is no value. */
  valueRange: SourceRange;
}

export interface Frontmatter {
  /** From the opening `---` to the end of the closing `---` line, its line break included. Where the Zyxd text starts. */
  range: SourceRange;
  /** False when the closing `---` is missing (an error); the block then ends at the first line that isn't frontmatter. */
  closed: boolean;
  /** Every `key: value`, in order. */
  entries: FrontmatterEntry[];
  /** The value of each key, from its first entry. */
  values: Record<string, FrontmatterValue>;
}

interface Line {
  start: number;
  /** Without the line break and trailing `\r`. */
  end: number;
  text: string;
}

function* linesFrom(source: string, start: number): Generator<Line> {
  let pos = start;
  while (pos <= source.length) {
    let nl = source.indexOf("\n", pos);
    if (nl === -1) nl = source.length;
    const end = nl > pos && source[nl - 1] === "\r" ? nl - 1 : nl;
    yield { start: pos, end, text: source.slice(pos, end) };
    if (nl >= source.length) return;
    pos = nl + 1;
  }
}

/** Offset after a line, its line break included. */
function after(source: string, line: Line): number {
  const nl = source.indexOf("\n", line.end);
  return nl === -1 ? source.length : nl + 1;
}

const isFence = (text: string) => /^---[ \t]*$/.test(text);
const KEY_LINE = /^([A-Za-z_][\w-]*)[ \t]*:(?=[ \t]|$)[ \t]*(.*)$/;
const ITEM_LINE = /^([ \t]*)-(?=[ \t]|$)[ \t]*(.*)$/;
/** Lines an unclosed block may hold: the block ends at the first other line. */
const LOOKS_LIKE_FRONTMATTER = /^(?:[ \t]*(?:#.*)?|[A-Za-z_][\w-]*[ \t]*:(?:[ \t].*)?|[ \t]*-(?:[ \t].*)?)$/;

/**
 * Where the Zyxd text starts: after the frontmatter, or 0 (1 after a byte order mark) when there
 * is none. Cheap, with no problems reported: for tokenizers and editors.
 */
export function frontmatterEnd(source: string): number {
  return findBlock(source)?.end ?? 0;
}

function findBlock(source: string): { start: number; end: number; closed: boolean; body: Line[] } | null {
  const first = source.charCodeAt(0) === 0xfeff ? 1 : 0;
  const lines = linesFrom(source, first);
  const open = lines.next();
  if (open.done || !isFence(open.value.text)) return null;
  const body: Line[] = [];
  for (const line of lines) {
    if (isFence(line.text)) return { start: open.value.start, end: after(source, line), closed: true, body };
    body.push(line);
  }
  // No closing line: keep the lines that look like frontmatter, so the Zyxd after them still works.
  let end = after(source, open.value);
  const kept: Line[] = [];
  for (const line of body) {
    if (!LOOKS_LIKE_FRONTMATTER.test(line.text)) break;
    kept.push(line);
    end = after(source, line);
  }
  return { start: open.value.start, end, closed: false, body: kept };
}

/** Reads the frontmatter at the top of `source`, or undefined when it has none. Problems go to `diags`. */
export function readFrontmatter(source: string, diags?: Diagnostics): Frontmatter | undefined {
  const block = findBlock(source);
  if (!block) return undefined;
  const fm: Frontmatter = { range: { start: block.start, end: block.end }, closed: block.closed, entries: [], values: {} };
  if (!block.closed) {
    diags?.error(Code.Frontmatter, "Frontmatter is not closed: add a line with only `---` after it", { start: block.start, end: block.start + 3 });
  }

  /** The key whose value is the `- item` lines below it. */
  let listEntry: FrontmatterEntry | null = null;
  for (const line of block.body) {
    const text = line.text;
    if (/^[ \t]*(?:#.*)?$/.test(text)) continue;

    const item = ITEM_LINE.exec(text);
    if (item) {
      const valueStart = line.start + text.length - item[2].length;
      if (!listEntry) {
        diags?.warning(Code.Frontmatter, "A list item needs a key on the line above it, like `tags:`", { start: line.start, end: line.end });
        continue;
      }
      const v = scalar(item[2], valueStart, diags);
      if (v.text !== "") (listEntry.value as string[]).push(v.text);
      listEntry.valueRange = { start: listEntry.valueRange.start === listEntry.keyRange.end ? valueStart : listEntry.valueRange.start, end: valueStart + v.length };
      continue;
    }

    listEntry = null;
    const kv = KEY_LINE.exec(text);
    if (!kv) {
      const msg = /^[ \t]/.test(text)
        ? "Nested values are not supported in frontmatter: write `key: value` at the start of the line"
        : "Not frontmatter: write `key: value`";
      diags?.warning(Code.Frontmatter, msg, { start: line.start, end: line.end });
      continue;
    }
    const key = kv[1];
    const keyRange = { start: line.start, end: line.start + key.length };
    const raw = kv[2];
    const valueStart = line.start + text.length - raw.length;
    let entry: FrontmatterEntry;
    if (raw.trim() === "" || raw.trimStart().startsWith("#")) {
      // `tags:` with `- item` lines below, or no value at all.
      entry = { key, keyRange, value: [], valueRange: { start: keyRange.end, end: keyRange.end } };
      listEntry = entry;
    } else if (raw.startsWith("[")) {
      const l = inlineList(raw, valueStart, diags);
      entry = { key, keyRange, value: l.items, valueRange: { start: valueStart, end: valueStart + l.length } };
    } else {
      const v = scalar(raw, valueStart, diags);
      entry = { key, keyRange, value: v.text, valueRange: { start: valueStart, end: valueStart + v.length } };
    }
    fm.entries.push(entry);
  }

  for (const entry of fm.entries) {
    // `tags:` with no items below is an empty value, not an empty list.
    if (Array.isArray(entry.value) && entry.value.length === 0 && entry.valueRange.start === entry.keyRange.end) entry.value = "";
    if (entry.key in fm.values) {
      const firstLine = lineNumber(source, fm.entries.find((e) => e.key === entry.key)!.keyRange.start);
      diags?.warning(Code.Frontmatter, `\`${entry.key}\` is already set on line ${firstLine}: this one is ignored`, entry.keyRange);
      continue;
    }
    fm.values[entry.key] = entry.value;
    if (diags) checkEntry(entry, diags);
  }
  return fm;
}

function checkEntry(entry: FrontmatterEntry, diags: Diagnostics): void {
  const { key, value } = entry;
  const where = entry.valueRange.end > entry.valueRange.start ? entry.valueRange : entry.keyRange;
  if (!(FRONTMATTER_KEYS as readonly string[]).includes(key)) {
    const near = closest(key, FRONTMATTER_KEYS);
    if (near) diags.warning(Code.Frontmatter, `Unknown frontmatter key \`${key}\``, entry.keyRange, { wrong: key, text: near });
    return;
  }
  if (value === "" || (Array.isArray(value) && value.length === 0)) {
    diags.warning(Code.Frontmatter, `\`${key}\` has no value`, entry.keyRange);
    return;
  }
  if (Array.isArray(value) && !LIST_KEYS.has(key)) {
    diags.warning(Code.Frontmatter, `\`${key}\` takes one value, not a list`, where);
    return;
  }
  if (key === "version" && !/^\d+\.\d+\.\d+$/.test(value as string)) {
    diags.warning(Code.Frontmatter, "`version` is written as major.minor.patch, like `1.2.0`", where);
  } else if (key === "zyxd") {
    const v = value as string;
    if (!/^\d+(?:\.\d+){0,2}$/.test(v)) {
      diags.warning(Code.Frontmatter, "`zyxd` is the oldest Zyxd version this file needs, like `0.6`", where);
    } else if (compareVersions(v, VERSION) > 0) {
      diags.warning(Code.NeedsNewerZyxd, `Needs Zyxd ${v}, this is ${VERSION}: some of it may not work until Zyxd is updated`, where);
    }
  }
}

/**
 * One value: plain text (a ` #` starts a comment), or text in `"..."` or `'...'`. `inList`: an item
 * of `[a, b]`, where the list goes on after a quoted item.
 */
function scalar(raw: string, start: number, diags?: Diagnostics, inList = false): { text: string; length: number } {
  const q = raw[0];
  if (q === '"' || q === "'") {
    let text = "";
    let i = 1;
    for (; i < raw.length; i++) {
      const c = raw[i];
      if (q === '"' && c === "\\" && i + 1 < raw.length) {
        const n = raw[++i];
        text += n === "n" ? "\n" : n === "t" ? "\t" : n;
      } else if (q === "'" && c === "'" && raw[i + 1] === "'") {
        text += "'";
        i++;
      } else if (c === q) {
        break;
      } else {
        text += c;
      }
    }
    if (i >= raw.length) {
      diags?.warning(Code.Frontmatter, `Unclosed text: add the closing \`${q}\``, { start, end: start + raw.length });
      return { text, length: raw.length };
    }
    const rest = raw.slice(i + 1);
    if (!inList && !/^[ \t]*(?:#.*)?$/.test(rest)) {
      diags?.warning(Code.Frontmatter, "Unexpected text after the closing quote", { start: start + i + 1, end: start + raw.length });
    }
    return { text, length: i + 1 };
  }
  const comment = /[ \t]#/.exec(raw);
  const text = (comment ? raw.slice(0, comment.index) : raw).trimEnd();
  return { text, length: text.length };
}

/** `[a, "b c", d]`. */
function inlineList(raw: string, start: number, diags?: Diagnostics): { items: string[]; length: number } {
  const items: string[] = [];
  let i = 1;
  while (i < raw.length) {
    while (raw[i] === " " || raw[i] === "\t" || raw[i] === ",") i++;
    if (i >= raw.length || raw[i] === "]") break;
    if (raw[i] === '"' || raw[i] === "'") {
      const v = scalar(raw.slice(i), start + i, diags, true);
      items.push(v.text);
      i += v.length;
    } else {
      let j = i;
      while (j < raw.length && raw[j] !== "," && raw[j] !== "]") j++;
      const item = raw.slice(i, j).trim();
      if (item !== "") items.push(item);
      i = j;
    }
  }
  if (raw[i] !== "]") {
    diags?.warning(Code.Frontmatter, "A list needs a closing `]`", { start, end: start + raw.length });
    return { items, length: raw.length };
  }
  const rest = raw.slice(i + 1);
  if (!/^[ \t]*(?:#.*)?$/.test(rest)) {
    diags?.warning(Code.Frontmatter, "Unexpected text after the closing `]`", { start: start + i + 1, end: start + raw.length });
  }
  return { items, length: i + 1 };
}

/** Compares `0.6` with `0.6.1` part by part; missing parts are 0. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

function lineNumber(source: string, offset: number): number {
  let n = 1;
  for (let i = source.indexOf("\n"); i !== -1 && i < offset; i = source.indexOf("\n", i + 1)) n++;
  return n;
}
