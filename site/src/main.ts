/**
 * The online demo (ZoeyNyxx/zyxd#6): the text on the left, the drawing area on the right.
 * The text editor and the drawing area are the plugin's own, from `src/editor` (`/editor`): every
 * change made in the drawing is a small edit of the text, as in Obsidian.
 * A static page: no server, no account. The drawing is kept in this browser (`localStorage`),
 * and a share link carries it in the URL.
 */
import { defaultKeymap, history, historyKeymap, indentWithTab, redo, toggleComment, undo } from "@codemirror/commands";
import { linter, lintGutter, type Diagnostic as CmDiagnostic } from "@codemirror/lint";
import { EditorState, Transaction } from "@codemirror/state";
import { EditorView, drawSelection, highlightActiveLine, keymap, lineNumbers } from "@codemirror/view";
import "../../src/editor/drawing.css";
import { editableShape, pointSourceRange, type EditResult } from "../../src/edit.js";
import { DrawingEditor, createCanvasMeasurer, renderDiagnostics, svgToPng, zyxLanguageSupport, type Guide } from "../../src/editor/index.js";
import { compileWithImports, type CompileResult } from "../../src/index.js";
import { browserUi } from "./browser-ui.js";
import { EXAMPLE_TEXT } from "./examples.js";
import { exampleFromHash } from "./examples-list.js";
import { decodeShare, encodeShare } from "./share.js";

const STORE_KEY = "zyxd-demo:text";
const DEFAULT_EXAMPLE = "first";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const coordinatesEl = $<HTMLSpanElement>("coordinates");
const problemsEl = $<HTMLDivElement>("problems");
const noticeEl = $<HTMLDivElement>("notice");
const examplesEl = $<HTMLSelectElement>("examples");
const toastEl = $<HTMLDivElement>("toast");

// ---- compiling ---------------------------------------------------------------------------

/** Measures text with the browser's fonts, so text fits its shapes as in Obsidian. */
const measurer = createCanvasMeasurer();
/** The demo has no libraries yet: every import is "not found", and the page says why. */
const noLibraries = () => Promise.resolve(null);
let pending: { source: string; promise: Promise<CompileResult> } | null = null;
/** The last result, for the drawing area: only used while the text is still the same. */
let latest: { source: string; result: CompileResult } | null = null;

/**
 * Compiles once per text; shared by the drawing area and the underlines. With the editor's
 * metadata (`data-zyx-*`), which the drawing area needs to know what was clicked.
 */
function compile(source: string): Promise<CompileResult> {
  if (pending?.source !== source) {
    const promise = compileWithImports(source, noLibraries, { measurer, metadata: true }).then((result) => {
      if (pending?.promise === promise) latest = { source, result };
      return result;
    });
    pending = { source, promise };
  }
  return pending.promise;
}

/** For downloads: plain SVG, without the editor's metadata. */
function compileForExport(source: string): Promise<CompileResult> {
  return compileWithImports(source, noLibraries, { measurer });
}

// ---- the drawing area ----------------------------------------------------------------------

/** Text changed by the drawing area: drawn again at once, not after the typing delay. */
const CANVAS = "zyxdraw.canvas";
const ui = browserUi((text) => toast(text));
/** The grid starts off, the mouse coordinates on (as in the plugin). */
const guides = new Set<Guide>(["coordinates"]);
let renderVersion = 0;

async function renderDrawing(source: string): Promise<void> {
  const version = ++renderVersion;
  const result = await compile(source);
  if (version !== renderVersion) return;
  drawing.show(result.svg, result.scene.frame.infinite ?? false);
  renderDiagnostics(problemsEl, source, result.diagnostics, (offset) => {
    const at = Math.min(offset, editor.state.doc.length);
    editor.dispatch({ selection: { anchor: at }, effects: EditorView.scrollIntoView(at, { y: "center" }) });
    editor.focus();
  });
  noticeEl.hidden = !/^[ \t]*import\b/m.test(source);
}

/** The text and its result, or null while a newer text is being compiled. */
function current(): { source: string; result: CompileResult } | null {
  return latest && latest.source === editor.state.doc.toString() ? latest : null;
}

/** An edit from the drawing area, made against `source`: one undo step, dropped if the text moved on. */
function applyEdit(edit: EditResult, source: string): void {
  for (const n of edit.notices) ui.notice(n);
  if (edit.edits.length === 0 || editor.state.doc.toString() !== source) return;
  editor.dispatch({
    changes: edit.edits.map((e) => ({ from: e.from, to: e.to, insert: e.insert })),
    annotations: Transaction.userEvent.of(CANVAS),
  });
}

/** Selects a range of the text and scrolls to it; `focus`: move the keyboard there too. */
function selectText(from: number, to: number, focus: boolean): void {
  const len = editor.state.doc.length;
  editor.dispatch({
    selection: { anchor: Math.min(from, len), head: Math.min(to, len) },
    effects: EditorView.scrollIntoView(Math.min(from, len), { y: "center" }),
  });
  if (focus) editor.focus();
}

const drawing = new DrawingEditor(
  $("drawing-area"),
  {
    current,
    apply: applyEdit,
    undo: () => undo(editor),
    redo: () => redo(editor),
    revealInSource: (path) => {
      const shape = latest && editableShape(latest.result.scene, path);
      if (shape) selectText(shape.source.range.start, shape.source.range.end, true);
    },
    defaultUnit: () => "percent",
    // A shape selected in the drawing: the text cursor goes to its line (the keyboard stays in the drawing).
    selectionChanged: (path) => {
      const cur = current();
      const shape = path && cur ? editableShape(cur.result.scene, path) : null;
      if (!shape) return;
      const at = shape.source.nameRange?.start ?? shape.source.keywordRange.start;
      selectText(at, at, false);
    },
    guideOn: (guide) => guides.has(guide),
    toggleGuide: (guide) => {
      if (guides.has(guide)) guides.delete(guide);
      else guides.add(guide);
      if (!guides.has("coordinates")) showCoordinates(null);
      drawing.refreshGuides();
    },
    showCoordinates: (text) => showCoordinates(text),
    // A point clicked in the drawing: its numbers are selected in the text.
    pointSelected: (path, index) => {
      const cur = current();
      const range = cur && pointSourceRange({ source: cur.source, scene: cur.result.scene }, path, index);
      if (range) selectText(range.start, range.end, false);
    },
    activeLayer: () => null,
    toolChanged: () => {},
  },
  ui,
);

function showCoordinates(text: string | null): void {
  coordinatesEl.textContent = text ?? "";
  coordinatesEl.classList.toggle("is-hidden", !text);
}

// ---- the text ----------------------------------------------------------------------------

async function lint(view: EditorView): Promise<CmDiagnostic[]> {
  const result = await compile(view.state.doc.toString());
  const length = view.state.doc.length;
  return result.diagnostics.map((d) => {
    const from = Math.min(d.range.start, length);
    let to = Math.min(d.range.end, length);
    if (to <= from && from < length) to = from + 1;
    return { from, to, severity: d.severity, message: `${d.message} (${d.code})`, source: "Zyxd" };
  });
}

let renderTimer = 0;
let saveTimer = 0;

const editor = new EditorView({
  parent: $("editor"),
  state: EditorState.create({
    doc: "",
    extensions: [
      lineNumbers(),
      highlightActiveLine(),
      drawSelection(),
      history(),
      keymap.of([{ key: "Mod-/", run: toggleComment }, ...defaultKeymap, ...historyKeymap, indentWithTab]),
      ...zyxLanguageSupport(),
      lintGutter(),
      linter(lint, { delay: 300 }),
      EditorView.updateListener.of((update) => {
        // Loading a drawing (a link, the menu) is not an edit: it keeps the saved drawing and the link.
        if (!update.docChanged || update.transactions.some((tr) => tr.isUserEvent(LOAD))) return;
        const text = update.state.doc.toString();
        window.clearTimeout(renderTimer);
        // An edit from the drawing is drawn again at once; typing waits a moment.
        if (update.transactions.some((tr) => tr.isUserEvent(CANVAS))) void renderDrawing(text);
        else renderTimer = window.setTimeout(() => void renderDrawing(text), 150);
        window.clearTimeout(saveTimer);
        saveTimer = window.setTimeout(() => localStorage.setItem(STORE_KEY, text), 500);
        // The link in the address bar is for the drawing as shared, not as edited since.
        if (location.hash) replaceHash("");
      }),
    ],
  }),
});

function replaceHash(hash: string): void {
  window.history.replaceState(null, "", `${location.pathname}${location.search}${hash}`);
}

/** The user event of a drawing being loaded rather than edited. */
const LOAD = "zyxd.load";

/** The text of the last example loaded, to ask before replacing edits. */
let loadedText = "";

function setText(text: string): void {
  loadedText = text;
  editor.dispatch({
    changes: { from: 0, to: editor.state.doc.length, insert: text },
    selection: { anchor: 0 },
    annotations: Transaction.userEvent.of(LOAD),
  });
  void renderDrawing(text);
}

// ---- toolbar -----------------------------------------------------------------------------

for (const e of EXAMPLE_TEXT) examplesEl.add(new Option(e.title, e.id));

examplesEl.addEventListener("change", () => {
  const example = EXAMPLE_TEXT.find((e) => e.id === examplesEl.value);
  examplesEl.value = "";
  if (!example) return;
  const current = editor.state.doc.toString();
  if (current.trim() !== "" && current !== loadedText && !window.confirm("Replace your drawing with this example?")) return;
  setText(example.text);
  localStorage.setItem(STORE_KEY, example.text);
  // The address bar now links to this example, until the text is changed.
  replaceHash(`#example=${example.id}`);
});

$("share").addEventListener("click", () => {
  void (async () => {
    const hash = `#${await encodeShare(editor.state.doc.toString())}`;
    replaceHash(hash);
    try {
      await navigator.clipboard.writeText(location.href);
      toast("Link copied. It holds the whole drawing.");
    } catch {
      toast("The link is in the address bar.");
    }
  })();
});

$("download-svg").addEventListener("click", () => {
  void compileForExport(editor.state.doc.toString()).then((r) => download(new Blob([r.svg], { type: "image/svg+xml" }), "drawing.svg"));
});

$("download-png").addEventListener("click", () => {
  void (async () => {
    const r = await compileForExport(editor.state.doc.toString());
    try {
      download(await svgToPng(r.svg, 2, r.scene.frame.background ?? "white"), "drawing.png");
    } catch (err) {
      toast(`PNG failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  })();
});

function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

let toastTimer = 0;
function toast(text: string): void {
  toastEl.textContent = text;
  toastEl.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (toastEl.hidden = true), 3000);
}

// ---- start -------------------------------------------------------------------------------

async function start(): Promise<void> {
  const hash = location.hash;
  // `#example=panda`: an example by name, always its current text. `#z=...`: a shared drawing.
  const linked = exampleFromHash(hash);
  const fromLink = linked ? (EXAMPLE_TEXT.find((e) => e.id === linked.id)?.text ?? null) : await decodeShare(hash);
  if (hash && fromLink === null) toast(hash.startsWith("#example=") ? "There is no example with that name." : "This link's drawing could not be read.");
  const fallback = EXAMPLE_TEXT.find((e) => e.id === DEFAULT_EXAMPLE)?.text ?? "";
  setText(fromLink ?? localStorage.getItem(STORE_KEY) ?? fallback);
}

void start();
