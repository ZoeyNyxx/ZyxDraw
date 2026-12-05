/**
 * Syntax colors for a Zyxd text editor.
 *
 * A small scanner marks token ranges, and a CodeMirror view plugin adds a CSS class to each
 * (`zyxdraw-tok-keyword`, ...). The host's CSS colors them (the plugin with the theme's code colors).
 * This only depends on `@codemirror/view` (no language package), which keeps it independent
 * of how Obsidian ships CodeMirror's language and highlighting modules.
 */
import { RangeSetBuilder, type Extension } from "@codemirror/state";
import { Decoration, ViewPlugin, type DecorationSet, type EditorView, type ViewUpdate } from "@codemirror/view";
import { SHAPES, STEP_NAMES, frontmatterEnd } from "../index.js";

export type TokenClass = "keyword" | "type" | "def" | "property" | "string" | "number" | "atom" | "comment" | "operator" | "variable";

export interface HighlightRange {
  from: number;
  to: number;
  cls: TokenClass;
}

const KEYWORDS = new Set(["style", "canvas", "shape", "clip", "gradient", "pattern", "stop", "import", "export", "from", "is", "layer", "preview", ...Object.keys(SHAPES)]);
/** The steps of a path written as steps (issue #41): keywords in a path's block only. */
const STEPS = new Set(STEP_NAMES);
/** `name is type(`: the word at the start of a line is a name when `is` follows it. */
const IS_FOLLOWS = /[ \t]+is\b/y;

const STRING = /"(?:[^"\\\n]|\\.)*"?/y;
const NUMBER = /-?(?:\d+\.?\d*|\.\d+)(?:%|px)?/y;
const COLOR = /#[0-9a-fA-F]{3,8}(?![\w])/y;
const IDENT = /[A-Za-z_][\w.-]*/y;
const ATTR_FOLLOWS = /\s*=/y;

/**
 * Colors of the frontmatter (ZoeyNyxx/zyxd#12), which ends at `end`: the `---` lines and comments
 * as comments, keys as properties, values as strings.
 */
function frontmatterHighlights(text: string, end: number, out: HighlightRange[]): void {
  let pos = text.charCodeAt(0) === 0xfeff ? 1 : 0;
  while (pos < end) {
    let nl = text.indexOf("\n", pos);
    if (nl === -1 || nl > end) nl = end;
    const line = text.slice(pos, nl).replace(/\r$/, "");
    const key = /^([A-Za-z_][\w-]*)([ \t]*:)/.exec(line);
    const item = /^([ \t]*)-(?=[ \t]|$)/.exec(line);
    let rest = 0;
    if (/^---[ \t]*$/.test(line) || /^[ \t]*#/.test(line)) {
      out.push({ from: pos, to: pos + line.length, cls: "comment" });
      rest = line.length;
    } else if (key) {
      out.push({ from: pos, to: pos + key[1].length, cls: "property" });
      out.push({ from: pos + key[1].length + key[2].length - 1, to: pos + key[1].length + key[2].length, cls: "operator" });
      rest = key[0].length;
    } else if (item) {
      out.push({ from: pos + item[1].length, to: pos + item[1].length + 1, cls: "operator" });
      rest = item[0].length;
    }
    // The value, up to a ` #` comment.
    const value = line.slice(rest);
    // A `#` inside quotes is text: look for a comment after the closing quote only.
    const q = /^[ \t]*(["'])/.exec(value);
    const searchFrom = q ? Math.max(value.lastIndexOf(q[1]) + 1, q[0].length) : 0;
    const found = /(?:^|[ \t])#/.exec(value.slice(searchFrom));
    const comment = found ? { index: found.index + searchFrom } : null;
    const valueText = comment ? value.slice(0, comment.index) : value;
    const lead = valueText.length - valueText.trimStart().length;
    const trimmed = valueText.trim();
    if (trimmed !== "") out.push({ from: pos + rest + lead, to: pos + rest + lead + trimmed.length, cls: "string" });
    if (comment) {
      const at = pos + rest + comment.index + (value[comment.index] === "#" ? 0 : 1);
      out.push({ from: at, to: pos + line.length, cls: "comment" });
    }
    pos = nl + 1;
  }
}

/** Classifies the tokens of a whole document. Ranges are sorted and do not overlap. */
export function scanHighlights(text: string): HighlightRange[] {
  const out: HighlightRange[] = [];
  const zyxdStart = frontmatterEnd(text);
  if (zyxdStart > 0) frontmatterHighlights(text, zyxdStart, out);
  let depth = 0;
  let atStart = true;
  /** An `import` or `export` line: its names, then `from` and the library name. */
  let listLine = false;
  let afterFrom = false;
  /** After a name: `is`, then the type. */
  let expectIs = false;
  let expectType = false;
  let afterEq = false;
  /** Indent of the `path` line whose block the next lines may be in, and of the current line. */
  let pathIndent: number | null = null;
  let lineIndent = 0;
  let i = zyxdStart;

  const match = (re: RegExp): string | null => {
    re.lastIndex = i;
    const m = re.exec(text);
    return m ? m[0] : null;
  };
  const push = (len: number, cls: TokenClass) => {
    out.push({ from: i, to: i + len, cls });
    i += len;
  };

  while (i < text.length) {
    const c = text[i];
    if (c === "\n") {
      i++;
      if (depth === 0) {
        atStart = true;
        listLine = afterFrom = expectIs = expectType = false;
      }
      continue;
    }
    if (c === " " || c === "\t" || c === "\r") {
      i++;
      continue;
    }

    let m: string | null;
    if (afterEq && (m = match(COLOR))) {
      afterEq = false;
      push(m.length, "atom");
    } else if (c === "#") {
      const nl = text.indexOf("\n", i);
      const end = nl === -1 ? text.length : nl;
      // A doc comment's tag (`## @hint ...`, ZoeyNyxx/zyxd#13) is colored as a keyword.
      const tag = atStart && depth === 0 ? /^##[ \t]*(@[A-Za-z_][\w-]*)/.exec(text.slice(i, end)) : null;
      if (tag) {
        push(tag[0].length - tag[1].length, "comment");
        push(tag[1].length, "keyword");
      }
      if (end > i) push(end - i, "comment");
    } else if ((m = match(STRING))) {
      afterEq = false;
      push(m.length, "string");
    } else if ((m = match(NUMBER))) {
      afterEq = false;
      push(m.length, "number");
    } else if ((m = match(IDENT))) {
      afterEq = false;
      if (depth === 0 && atStart) {
        atStart = false;
        lineIndent = i - (text.lastIndexOf("\n", i - 1) + 1);
        if (pathIndent !== null && lineIndent <= pathIndent) pathIndent = null;
        const inPath = pathIndent !== null;
        IS_FOLLOWS.lastIndex = i + m.length;
        if (IS_FOLLOWS.test(text)) {
          expectIs = true;
          push(m.length, "def");
        } else {
          listLine = m === "import" || m === "export";
          if (m === "path") pathIndent = lineIndent;
          push(m.length, KEYWORDS.has(m) || (inPath && STEPS.has(m)) ? "keyword" : "type");
        }
      } else if (depth === 0 && expectIs && m === "is") {
        expectIs = false;
        expectType = true;
        push(m.length, "keyword");
      } else if (depth === 0 && expectType) {
        expectType = false;
        if (m === "path") pathIndent = lineIndent;
        push(m.length, KEYWORDS.has(m) ? "keyword" : "type");
      } else if (depth === 0 && listLine) {
        if (m === "from") afterFrom = true;
        push(m.length, m === "from" || m === "as" ? "keyword" : afterFrom ? "variable" : "def");
      } else {
        ATTR_FOLLOWS.lastIndex = i + m.length;
        const isAttr = depth > 0 && ATTR_FOLLOWS.test(text);
        push(m.length, isAttr ? "property" : "variable");
      }
    } else {
      atStart = false;
      expectIs = expectType = false; // an import or export line keeps going after `,` and `*`
      if (c === "(") depth++;
      else if (c === ")") depth = Math.max(0, depth - 1);
      if (c === "=") {
        afterEq = true;
        push(1, "operator");
      } else {
        i++;
      }
    }
  }
  return out;
}

const MARKS: Record<TokenClass, Decoration> = Object.fromEntries(
  (["keyword", "type", "def", "property", "string", "number", "atom", "comment", "operator", "variable"] as TokenClass[]).map((c) => [
    c,
    Decoration.mark({ class: `zyxdraw-tok-${c}` }),
  ]),
) as Record<TokenClass, Decoration>;

function build(view: EditorView): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  for (const t of scanHighlights(view.state.doc.toString())) {
    if (t.to > t.from) builder.add(t.from, t.to, MARKS[t.cls]);
  }
  return builder.finish();
}

/** Ranges of the content of ```zyxd (or ~~~zyxd) fenced blocks in a markdown document. */
export function zyxdCodeBlocks(text: string): { from: number; to: number }[] {
  const blocks: { from: number; to: number }[] = [];
  const open = /^[ \t]*(`{3,}|~{3,})[ \t]*zyxd\b[^\n]*$/gm;
  let m: RegExpExecArray | null;
  while ((m = open.exec(text)) !== null) {
    const from = Math.min(text.length, m.index + m[0].length + 1);
    const fence = m[1];
    const close = new RegExp(`^[ \\t]*${fence[0] === "`" ? "`" : "~"}{${fence.length},}[ \\t]*$`, "gm");
    close.lastIndex = from;
    const c = close.exec(text);
    const to = c ? c.index : text.length;
    blocks.push({ from, to });
    open.lastIndex = c ? c.index + c[0].length : text.length;
  }
  return blocks;
}

function buildCodeBlocks(view: EditorView): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  const text = view.state.doc.toString();
  for (const block of zyxdCodeBlocks(text)) {
    for (const t of scanHighlights(text.slice(block.from, block.to))) {
      if (t.to > t.from) builder.add(block.from + t.from, block.from + t.to, MARKS[t.cls]);
    }
  }
  return builder.finish();
}

function highlighter(fn: (view: EditorView) => DecorationSet): Extension {
  return ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;
      constructor(view: EditorView) {
        this.decorations = fn(view);
      }
      update(update: ViewUpdate) {
        if (update.docChanged) this.decorations = fn(update.view);
      }
    },
    { decorations: (v) => v.decorations },
  );
}

/** Highlighting for the whole document (the .zyxd editor). */
export function zyxHighlighting(): Extension {
  return highlighter(build);
}

/** Highlighting for ```zyxd blocks inside Obsidian's markdown editor. */
export function zyxCodeBlockHighlighting(): Extension {
  return highlighter(buildCodeBlocks);
}
