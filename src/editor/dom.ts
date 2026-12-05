/**
 * Browser helpers for showing a drawing: mounting its SVG, listing its problems, measuring text
 * and making a PNG. Plain DOM only. Each takes its document from the element it works in, so it
 * also works in a second window (a pop-out window in the plugin).
 */
import type { Diagnostic } from "../diagnostics.js";
import { formatProblems, problemsOf } from "../inspect.js";
import type { FontSpec, TextMeasurer } from "../layout/layout.js";

/** Replaces the content of `container` with the given SVG string, without using innerHTML. */
export function mountSvg(container: HTMLElement, svg: string): void {
  const doc = container.ownerDocument;
  container.replaceChildren();
  const parsed = new DOMParser().parseFromString(svg, "image/svg+xml");
  if (parsed.querySelector("parsererror")) {
    const pre = doc.createElement("pre");
    pre.textContent = "Zyxd: invalid SVG output";
    container.appendChild(pre);
    return;
  }
  const el = doc.importNode(parsed.documentElement, true);
  uniqueIds(el);
  container.appendChild(el);
}

let idCounter = 0;
/** Attributes that point at an element by id: `url(#id)` (or `#id` for href). */
const REF_ATTRS = ["fill", "stroke", "clip-path", "marker-start", "marker-mid", "marker-end", "mask", "filter"];

/**
 * Gives every id in a drawing (gradients, patterns, clips, arrow markers, shadows) a prefix unique
 * in the page. Drawings on one page share one document, so two drawings that both define `sky`
 * would otherwise both show the first one's colors. Exported SVG keeps the readable ids.
 */
export function uniqueIds(root: Element): void {
  const withId = Array.from(root.querySelectorAll("[id]"));
  if (withId.length === 0) return;
  const prefix = `zyx${++idCounter}-`;
  const ids = new Set<string>();
  for (const el of withId) {
    ids.add(el.id);
    el.id = prefix + el.id;
  }
  const fix = (value: string) => value.replace(/url\(#([^)]+)\)/g, (m: string, id: string) => (ids.has(id) ? `url(#${prefix}${id})` : m));
  for (const el of [root, ...Array.from(root.querySelectorAll("*"))]) {
    for (const attr of REF_ATTRS) {
      const v = el.getAttribute(attr);
      if (v && v.includes("url(#")) el.setAttribute(attr, fix(v));
    }
    const href = el.getAttribute("href");
    if (href?.startsWith("#") && ids.has(href.slice(1))) el.setAttribute("href", `#${prefix}${href.slice(1)}`);
  }
}

/**
 * Lists problems as "Line N: message CODE" in a `<ul>`, replacing the content of `container`.
 * Classes: `zyxdraw-problem is-error` (or `is-warning`), `zyxdraw-problem-line`,
 * `zyxdraw-problem-code`, and `is-clickable` when `onClick` is given; it gets the problem's
 * offset in the text. A problem with a help page (such as "How to get libraries") ends with a
 * link to it (`zyxdraw-problem-help`), opened in a new window.
 *
 * With `copy`, a "Copy problems" button (`zyxdraw-problems-copy`) comes first (ZoeyNyxx/zyxd#11).
 * A click passes `onCopy` the problems as `zyxd check` prints them (`formatProblems`, with
 * `copy.file` as the file name) and how many there are. The host writes the clipboard and says
 * so, its own way.
 */
export function renderDiagnostics(
  container: HTMLElement,
  source: string,
  diagnostics: readonly Diagnostic[],
  onClick?: (offset: number) => void,
  copy?: { file: string; onCopy: (text: string, count: number) => void },
): void {
  const doc = container.ownerDocument;
  container.replaceChildren();
  if (diagnostics.length === 0) return;
  const span = (cls: string | null, text: string) => {
    const s = doc.createElement("span");
    if (cls) s.className = cls;
    s.textContent = text;
    return s;
  };
  if (copy) {
    const button = doc.createElement("button");
    button.type = "button";
    button.className = "zyxdraw-problems-copy";
    button.textContent = "Copy problems";
    button.title = "Copy the problems as text, for example to paste to an AI";
    button.addEventListener("click", () => copy.onCopy(formatProblems(copy.file, problemsOf(source, diagnostics)), diagnostics.length));
    container.appendChild(button);
  }
  const list = doc.createElement("ul");
  for (const d of diagnostics) {
    const line = source.slice(0, d.range.start).split("\n").length;
    const item = doc.createElement("li");
    item.className = `zyxdraw-problem is-${d.severity}`;
    item.append(span("zyxdraw-problem-line", `Line ${line}`), span(null, ` ${d.message} `), span("zyxdraw-problem-code", d.code));
    if (d.help) {
      // A page that explains the fix (ZoeyNyxx/zyxd#14). Following it doesn't also jump to the line.
      const link = doc.createElement("a");
      link.className = "zyxdraw-problem-help";
      link.href = d.help.url;
      link.target = "_blank";
      link.rel = "noopener";
      link.textContent = d.help.text;
      link.addEventListener("click", (e) => e.stopPropagation());
      item.append(" ", link);
    }
    if (onClick) {
      item.classList.add("is-clickable");
      item.addEventListener("click", () => onClick(d.range.start));
    }
    list.appendChild(item);
  }
  container.appendChild(list);
}

/**
 * Measures text with the real fonts through a hidden canvas, so text fits its shapes the way the
 * browser draws it. Falls back to an estimate when the canvas is not available.
 */
export function createCanvasMeasurer(doc: Document = document): TextMeasurer {
  const ctx = doc.createElement("canvas").getContext("2d");
  return {
    measure(text: string, font: FontSpec) {
      const lines = text.split("\n");
      const height = lines.length * font.size * 1.2;
      if (!ctx) {
        const longest = Math.max(...lines.map((l) => l.length));
        return { width: longest * font.size * 0.6, height };
      }
      ctx.font = `${font.style ?? "normal"} ${font.weight ?? "normal"} ${font.size}px ${font.family ?? "sans-serif"}`;
      const width = Math.max(...lines.map((l) => ctx.measureText(l).width));
      return { width, height };
    },
  };
}

/** Renders an SVG string to a PNG through a canvas (desktop and mobile browsers). */
export async function svgToPng(svg: string, scale: number, background: string | null, doc: Document = document): Promise<Blob> {
  const width = Number(/<svg[^>]*\swidth="([\d.]+)"/.exec(svg)?.[1] ?? 400);
  const height = Number(/<svg[^>]*\sheight="([\d.]+)"/.exec(svg)?.[1] ?? 300);
  const img = doc.createElement("img");
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();

  const canvas = doc.createElement("canvas");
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
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("PNG export failed"))), "image/png"),
  );
}
