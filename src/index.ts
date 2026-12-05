// @zoeynyxx/zyxd: the main entry. Compile Zyxd text to SVG, read its problems, export.
// Pure TypeScript: no DOM, no file access. Runs in Node and browsers.
export { compile, compileWithImports, type CompileOptions, type CompileResult } from "./compile.js";
export { Code, Diagnostics, type Diagnostic, type DidYouMean, type Help, type Severity, type Suggestion } from "./diagnostics.js";
export { closest } from "./suggest.js";
export { INSPECT_FORMAT, formatProblems, inspect, problemsOf,type InspectBox, type InspectConnector, type InspectResult, type InspectShape, type Problem } from "./inspect.js";

// This package's version, and a file's frontmatter (ZoeyNyxx/zyxd#12).
export { VERSION } from "./version.js";
export { DOC_TAGS, type DocComment } from "./syntax/doc-comment.js";
export { FRONTMATTER_KEYS, compareVersions, frontmatterEnd, readFrontmatter, type Frontmatter, type FrontmatterEntry, type FrontmatterValue } from "./syntax/frontmatter.js";

// The pipeline's stages, for hosts that need one of them alone.
export { parse } from "./syntax/parser.js";
export { resolve } from "./resolve/resolve.js";
export { layout, approxMeasurer } from "./layout/layout.js";
export { render, esc as escapeXml } from "./render/render.js";

// Libraries (.zyxdl) and their names.
export { LIBRARY_HELP, loadLibraries, importCandidates, isLibraryPath, misplacedCandidates, type ReadFile } from "./resolve/library.js";
export { libraryFile, libraryNameProblem } from "./syntax/library-name.js";

// Export to other formats.
export { toJsonCanvas, type JsonCanvas } from "./export/json-canvas.js";

// What the language has: built-in shapes, their attributes, and path steps.
export { GRADIENT, PATTERN, SHAPES, STOP, isShapeType, type ShapeType, type AttrSpec } from "./builtins/catalog.js";
export { compileSteps, PATH_STEPS, STEP_NAMES, stepSpec, type CompiledSteps, type StepSpec } from "./resolve/path-steps.js";

// Types.
export type { Shape, Model, Frame, GradientDef, PatternDef, Gallery } from "./resolve/resolve.js";
export type { Box, Placed, FontSpec, TextMeasurer, Scene } from "./layout/layout.js";
export type { SourceRange, SyntaxTree, Statement, Attr, Value, ImportName } from "./syntax/ast.js";
