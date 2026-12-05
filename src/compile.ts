// Source text to SVG. Pure TypeScript: no DOM, no file access.
import { fitInfiniteFrame } from "./bounds.js";
import { layoutHints } from "./hints.js";
import { Diagnostics, type Diagnostic } from "./diagnostics.js";
import { arrangeGallery } from "./gallery.js";
import { approxMeasurer, layout, type Scene, type TextMeasurer } from "./layout/layout.js";
import { render } from "./render/render.js";
import { loadLibraries, type ReadFile } from "./resolve/library.js";
import { resolve } from "./resolve/resolve.js";
import type { SyntaxTree } from "./syntax/ast.js";
import type { FrontmatterValue } from "./syntax/frontmatter.js";
import { parse } from "./syntax/parser.js";

export interface CompileOptions {
  /** Real text measurement (a browser host). Defaults to a deterministic approximation. */
  measurer?: TextMeasurer;
  /** Add data-zyx-* attributes for an editor. */
  metadata?: boolean;
  /** Path of this file, for relative imports. */
  path?: string;
  /** Library sources by path. Load them first with `loadLibraries`. */
  libraries?: Map<string, string>;
  /** Path of the host's library folder, searched after the file's own folder. */
  libraryFolder?: string;
  /** A library's gallery: the width to fit columns in, in pixels. */
  galleryWidth?: number;
  /** A library's custom shapes left out of its gallery. */
  galleryHidden?: readonly string[];
}

export interface CompileResult {
  tree: SyntaxTree;
  scene: Scene;
  svg: string;
  /** Sorted by position in the source. */
  diagnostics: Diagnostic[];
  /** The frontmatter's values (ZoeyNyxx/zyxd#12), such as `name` and `version`; undefined without frontmatter. Ranges are in `tree.frontmatter`. */
  frontmatter?: Record<string, FrontmatterValue>;
}

/**
 * Source text to SVG: parse -> resolve -> layout -> render.
 * Never throws on user input. Problems are in `diagnostics`, and everything that can still be
 * drawn is drawn.
 */
export function compile(source: string, options: CompileOptions = {}): CompileResult {
  const diags = new Diagnostics();
  const tree = parse(source, diags);
  const model = resolve(tree, diags, {
    path: options.path,
    source,
    libraries: options.libraries,
    libraryFolder: options.libraryFolder,
    galleryHidden: options.galleryHidden,
  });
  const measurer = options.measurer ?? approxMeasurer;
  if (model.gallery) {
    // A library's cells are placed once their sizes are known (problems come from the second layout).
    arrangeGallery(model, layout(model, new Diagnostics(), measurer), options.galleryWidth);
  }
  const scene = layout(model, diags, measurer);
  fitInfiniteFrame(scene);
  // A library's gallery is laid out by ZyxDraw, not the author: no hints there.
  if (!model.gallery) layoutHints(scene, diags);
  const values = tree.frontmatter?.values;
  // A drawing's `title` and `description` describe the exported SVG; a library's gallery is not exported.
  const about = values && !model.gallery ? { title: text(values.title), description: text(values.description) } : {};
  const svg = render(scene, { metadata: options.metadata, ...about });
  diags.placeSuggestions(source);
  const diagnostics = [...diags.list].sort((a, b) => a.range.start - b.range.start);
  const result: CompileResult = { tree, scene, svg, diagnostics };
  if (values) result.frontmatter = values;
  return result;
}

/** A frontmatter value as one text, or undefined (a list is not a title). */
function text(value: FrontmatterValue | undefined): string | undefined {
  return typeof value === "string" && value !== "" ? value : undefined;
}

/** Loads imported libraries through `read`, then compiles. */
export async function compileWithImports(
  source: string,
  read: ReadFile,
  options: Omit<CompileOptions, "libraries"> = {},
): Promise<CompileResult> {
  const libraries = await loadLibraries(source, options.path ?? "", read, options.libraryFolder);
  return compile(source, { ...options, libraries });
}
