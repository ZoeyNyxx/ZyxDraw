/**
 * `@zoeynyxx/zyxd/editor`: the parts of a Zyxd editor shared by the Obsidian plugin and the online
 * demo (ZoeyNyxx/zyxd#6 step 2, kapilsharma/ZyxDraw#66). Browsers only.
 *
 * The text editor pieces are CodeMirror 6 extensions. CodeMirror is a peer dependency: the host
 * brings its own copy (Obsidian ships one), so there is only ever one in the page.
 *
 * Unstable: this entry changes in any 0.x release while the editor moves here.
 */
export { scanHighlights, zyxdCodeBlocks, zyxHighlighting, zyxCodeBlockHighlighting, type HighlightRange, type TokenClass } from "./highlight.js";
export { zyxLanguageSupport } from "./language.js";
export { createCanvasMeasurer, mountSvg, renderDiagnostics, svgToPng, uniqueIds } from "./dom.js";
