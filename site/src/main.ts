/**
 * The online demo (ZoeyNyxx/zyxd#6, step 1): the text on the left, the drawing on the right.
 * A static page: no server, no account. The drawing is kept in this browser (`localStorage`),
 * and a share link carries it in the URL.
 */
import { defaultKeymap, history, historyKeymap, indentWithTab, toggleComment } from "@codemirror/commands";
import { linter, lintGutter, type Diagnostic as CmDiagnostic } from "@codemirror/lint";
import { EditorState, Transaction } from "@codemirror/state";
import { EditorView, drawSelection, highlightActiveLine, keymap, lineNumbers } from "@codemirror/view";
import { compileWithImports, type CompileResult, type FontSpec, type TextMeasurer } from "../../src/index.js";
import { EXAMPLE_TEXT } from "./examples.js";
import { exampleFromHash } from "./examples-list.js";
import { zyxLanguageSupport } from "./language.js";
import { decodeShare, encodeShare } from "./share.js";

const STORE_KEY = "zyxd-demo:text";
const DEFAULT_EXAMPLE = "first";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const drawingEl = $<HTMLDivElement>("drawing");
const problemsEl = $<HTMLUListElement>("problems");
const noticeEl = $<HTMLDivElement>("notice");
const examplesEl = $<HTMLSelectElement>("examples");
const toastEl = $<HTMLDivElement>("toast");

// ---- compiling ---------------------------------------------------------------------------

/** Measures text with the browser's fonts, so text fits its shapes as in Obsidian. */
function canvasMeasurer(): TextMeasurer {
  const ctx = document.createElement("canvas").getContext("2d");
  return {
    measure(text: string, font: FontSpec) {
      const lines = text.split("\n");
      const height = lines.length * font.size * 1.2;
      if (!ctx) return { width: Math.max(...lines.map((l) => l.length)) * font.size * 0.6, height };
      ctx.font = `${font.style ?? "normal"} ${font.weight ?? "normal"} ${font.size}px ${font.family ?? "sans-serif"}`;
      return { width: Math.max(...lines.map((l) => ctx.measureText(l).width)), height };
    },
  };
}

const measurer = canvasMeasurer();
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
  const doc = new DOMParser().parseFromString(result.svg, "image/svg+xml");
  drawingEl.replaceChildren();
  if (!doc.querySelector("parsererror")) {
    const svg = document.importNode(doc.documentElement, true) as unknown as SVGSVGElement;
    drawingEl.appendChild(svg);
    fitDrawing();
  }
  renderProblems(source, result);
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

function renderProblems(source: string, result: CompileResult): void {
  problemsEl.replaceChildren();
  for (const d of result.diagnostics) {
    const item = document.createElement("li");
    item.className = `problem is-${d.severity}`;
    const line = document.createElement("span");
    line.className = "problem-line";
    line.textContent = `Line ${source.slice(0, d.range.start).split("\n").length}`;
    const code = document.createElement("span");
    code.className = "problem-code";
    code.textContent = d.code;
    item.append(line, ` ${d.message} `, code);
    item.addEventListener("click", () => {
      const at = Math.min(d.range.start, editor.state.doc.length);
      editor.dispatch({ selection: { anchor: at }, effects: EditorView.scrollIntoView(at, { y: "center" }) });
      editor.focus();
    });
    problemsEl.appendChild(item);
  }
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

/** An SVG string to a PNG through a canvas (the same way as the plugin's export). */
async function svgToPng(svg: string, scale: number, background: string | null): Promise<Blob> {
  const width = Number(/<svg[^>]*\swidth="([\d.]+)"/.exec(svg)?.[1] ?? 400);
  const height = Number(/<svg[^>]*\sheight="([\d.]+)"/.exec(svg)?.[1] ?? 300);
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");
  ctx.scale(scale, scale);
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.drawImage(img, 0, 0, width, height);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no image"))), "image/png"));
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
