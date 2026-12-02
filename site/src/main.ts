/**
 * The online demo (ZoeyNyxx/zyxd#6): the text on the left, the drawing on the right.
 * The text editor and the drawing helpers are the plugin's own, from `src/editor` (`/editor`).
 * A static page: no server, no account. The drawing is kept in this browser (`localStorage`),
 * and a share link carries it in the URL.
 */
import { defaultKeymap, history, historyKeymap, indentWithTab, toggleComment } from "@codemirror/commands";
import { linter, lintGutter, type Diagnostic as CmDiagnostic } from "@codemirror/lint";
import { EditorState, Transaction } from "@codemirror/state";
import { EditorView, drawSelection, highlightActiveLine, keymap, lineNumbers } from "@codemirror/view";
import { createCanvasMeasurer, mountSvg, renderDiagnostics, svgToPng, zyxLanguageSupport } from "../../src/editor/index.js";
import { compileWithImports, type CompileResult } from "../../src/index.js";
import { EXAMPLE_TEXT } from "./examples.js";
import { exampleFromHash } from "./examples-list.js";
import { decodeShare, encodeShare } from "./share.js";

const STORE_KEY = "zyxd-demo:text";
const DEFAULT_EXAMPLE = "first";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const drawingEl = $<HTMLDivElement>("drawing");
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

/** Compiles once per text; shared by the drawing and the underlines. */
function compile(source: string): Promise<CompileResult> {
  if (pending?.source !== source) {
    const promise = compileWithImports(source, noLibraries, { measurer });
    pending = { source, promise };
  }
  return pending.promise;
}

// ---- the drawing area ----------------------------------------------------------------------

let renderVersion = 0;

async function renderDrawing(source: string): Promise<void> {
  const version = ++renderVersion;
  const result = await compile(source);
  if (version !== renderVersion) return;
  mountSvg(drawingEl, result.svg);
  fitDrawing();
  renderDiagnostics(problemsEl, source, result.diagnostics, (offset) => {
    const at = Math.min(offset, editor.state.doc.length);
    editor.dispatch({ selection: { anchor: at }, effects: EditorView.scrollIntoView(at, { y: "center" }) });
    editor.focus();
  });
  noticeEl.hidden = !/^[ \t]*import\b/m.test(source);
  fitDrawing(); // again, now that the problems and the notice take their room
}

/**
 * Sizes the drawing to the drawing area: bigger than its own size up to twice, and only as far as
 * the area's height allows, so the whole drawing shows. Never smaller than its own size: a very
 * tall drawing scrolls.
 */
function fitDrawing(): void {
  const svg = drawingEl.querySelector("svg");
  const width = Number(svg?.getAttribute("width")) || 0;
  const height = Number(svg?.getAttribute("height")) || 0;
  if (!svg || width <= 0 || height <= 0) return;
  const area = drawingEl.closest(".drawing-area");
  // The area's padding (2 x 16) and the paper's (2 x 16), and room for a line of problems.
  const room = (area?.clientHeight ?? 0) - 64 - problemsEl.offsetHeight - (noticeEl.hidden ? 0 : noticeEl.offsetHeight + 12);
  const fitsHeight = room > 0 ? (width * room) / height : width * 2;
  svg.style.maxWidth = `${Math.max(width, Math.min(width * 2, fitsHeight))}px`;
}

window.addEventListener("resize", fitDrawing);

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
        renderTimer = window.setTimeout(() => void renderDrawing(text), 150);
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
  void compile(editor.state.doc.toString()).then((r) => download(new Blob([r.svg], { type: "image/svg+xml" }), "drawing.svg"));
});

$("download-png").addEventListener("click", () => {
  void (async () => {
    const r = await compile(editor.state.doc.toString());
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
