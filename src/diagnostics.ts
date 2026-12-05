import type { SourceRange } from "./syntax/ast.js";

/** `hint` (ZoeyNyxx/zyxd#9): likely a mistake in the layout, never an error; editors show it faintly. */
export type Severity = "error" | "warning" | "hint";

/** "Did you mean" (ZoeyNyxx/zyxd#7): the known name to write instead of a misspelled one. */
export interface Suggestion {
  /** The name to write. */
  text: string;
  /** The misspelled name in the source: replace this range with `text`. */
  range: SourceRange;
}

export interface Diagnostic {
  code: string;
  message: string;
  severity: Severity;
  range: SourceRange;
  /** A likely fix for a misspelled name. The message says it too ("Did you mean ..."). */
  suggestion?: Suggestion;
  /** A page that explains how to fix it, such as how to get a library (ZoeyNyxx/zyxd#14). Each host shows it its own way. */
  help?: Help;
}

/** A link to a page that helps with a problem. */
export interface Help {
  /** The link's words, such as "How to get libraries". */
  text: string;
  url: string;
}

/** What a problem's maker passes for "did you mean": the misspelled name and the known one. */
export interface DidYouMean {
  wrong: string;
  text: string;
}

/**
 * Stable error codes. Messages can change, codes should not.
 *   ZYX0xx  syntax (parser)
 *   ZYX1xx  meaning (resolve)
 *   ZYX2xx  layout
 *   ZYX3xx  layout hints: likely mistakes, never errors (severity `hint`)
 */
export const Code = {
  UnclosedParen: "ZYX001",
  ExpectedEquals: "ZYX002",
  UnterminatedString: "ZYX003",
  Indentation: "ZYX004",
  UnexpectedIndent: "ZYX005",
  MissingValue: "ZYX006",
  ExpectedParen: "ZYX007",
  UnexpectedChar: "ZYX008",
  TrailingText: "ZYX009",
  UnexpectedCloseParen: "ZYX010",
  EmptyBlock: "ZYX011",
  ExpectedStatement: "ZYX012",
  /** `rect box(...)`: the name now comes first, `box is rect(...)`. */
  OldSyntax: "ZYX013",
  /** A name that is a keyword or a shape type (`is`, `rect`, `style`, ...). */
  ReservedName: "ZYX014",
  /** A library name in an import that is not `folder.file` (a `/`, an extension, other characters). */
  InvalidLibraryName: "ZYX015",
  /** Frontmatter (ZoeyNyxx/zyxd#12): not closed (an error), or a line, key or value it cannot use (warnings). */
  Frontmatter: "ZYX016",
  /** Frontmatter `zyxd:` names a newer Zyxd than this one (a warning). */
  NeedsNewerZyxd: "ZYX017",
  /** A doc comment (`##` above a custom shape, ZoeyNyxx/zyxd#13) with a misspelled tag, an unknown parameter or no text (warnings). */
  DocComment: "ZYX018",

  UnknownType: "ZYX101",
  NotSupportedYet: "ZYX102",
  DuplicateName: "ZYX103",
  UnknownAttribute: "ZYX104",
  DuplicateAttribute: "ZYX105",
  InvalidValue: "ZYX106",
  OutOfRange: "ZYX107",
  PercentNotSupported: "ZYX108",
  MissingRequired: "ZYX109",
  UnknownStyle: "ZYX110",
  ChildrenNotAllowed: "ZYX111",
  Canvas: "ZYX112",
  UnexpectedPositional: "ZYX113",
  InvalidGeometry: "ZYX114",
  ConflictingAttributes: "ZYX115",
  ImportNotFound: "ZYX116",
  CircularImport: "ZYX117",
  CircularShape: "ZYX118",
  InvalidDefinition: "ZYX119",
  PrivatePart: "ZYX120",
  UnknownClip: "ZYX121",
  InvalidClip: "ZYX122",
  InvalidGradient: "ZYX123",
  /** `layer` inside a group, a custom shape or another layer: layers are top level only. */
  LayerNotTopLevel: "ZYX124",
  /** `canvas` or a shape at the top level of a `.zyxdl` library: a library draws nothing. */
  LibraryDraws: "ZYX125",
  /** `export` in a drawing, or of a name the library does not have. */
  Export: "ZYX126",
  /** `preview():` in a drawing, twice, with a built-in shape or a position inside (issue #23). */
  Preview: "ZYX127",
  /** A path with both `d` and steps in a block (issue #41). */
  PathStepsAndD: "ZYX128",
  /** A step of a path that is unknown, in the wrong place, or written wrongly (issue #41). */
  InvalidStep: "ZYX129",
  /** A pattern without a name, or with a `gap` or `size` of 0 (issue #4). */
  InvalidPattern: "ZYX130",

  UnknownShape: "ZYX201",
  PositionConflict: "ZYX202",
  CircularAnchor: "ZYX203",
  PercentNeedsSize: "ZYX204",
  AnchorToLine: "ZYX205",
  LayoutLimit: "ZYX206",

  /** A text mostly inside a shape, but crossing its edge (issue #9). */
  TextSpills: "ZYX301",
  /** A shape entirely outside a fixed-size canvas. */
  OutsideCanvas: "ZYX302",
  /** A connector running through a shape it does not join. */
  LineThroughShape: "ZYX303",
} as const;

export class Diagnostics {
  readonly list: Diagnostic[] = [];
  private readonly seen = new Set<string>();

  /** The misspelled name of each problem with a suggestion, to find it in the source (`placeSuggestions`). */
  private readonly wrongNames = new Map<Diagnostic, string>();

  /** `suggest`: a likely fix for a misspelled name; the message gets "Did you mean ...?". `help`: a page that explains the fix. */
  error(code: string, message: string, range: SourceRange, suggest?: DidYouMean | null, help?: Help): void {
    const d = this.make(code, message, "error", range, suggest);
    if (help) d.help = help;
    this.add(d);
  }

  warning(code: string, message: string, range: SourceRange, suggest?: DidYouMean | null): void {
    this.add(this.make(code, message, "warning", range, suggest));
  }

  /** A likely mistake in the layout (ZoeyNyxx/zyxd#9): never an error. */
  hint(code: string, message: string, range: SourceRange): void {
    this.add(this.make(code, message, "hint", range));
  }

  private make(code: string, message: string, severity: Severity, range: SourceRange, suggest?: DidYouMean | null): Diagnostic {
    if (!suggest) return { code, message, severity, range };
    const d: Diagnostic = { code, message: `${message}. Did you mean \`${suggest.text}\`?`, severity, range, suggestion: { text: suggest.text, range } };
    this.wrongNames.set(d, suggest.wrong);
    return d;
  }

  /**
   * Narrows each suggestion's range to the misspelled name itself, found in the problem's range
   * of `source` (a problem's range can be a whole attribute, like `right-of=apii 60`). A
   * suggestion whose name is not found there is dropped; the message keeps the hint.
   */
  placeSuggestions(source: string): void {
    for (const d of this.list) {
      const wrong = this.wrongNames.get(d);
      if (!d.suggestion || wrong === undefined) continue;
      const { start, end } = d.range;
      const text = source.slice(start, end);
      const word = new RegExp(`(?<![\\w.-])${wrong.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w.-])`).exec(text);
      if (word) d.suggestion = { text: d.suggestion.text, range: { ...d.range, start: start + word.index, end: start + word.index + wrong.length } };
      else delete d.suggestion;
    }
  }

  protected add(d: Diagnostic): void {
    // The same problem can be found more than once (e.g. a style used by many shapes).
    const key = `${d.code}:${d.range.start}:${d.range.end}:${d.message}`;
    if (this.seen.has(key)) return;
    this.seen.add(key);
    this.list.push(d);
  }
}

/**
 * Forwards problems found in another place (a library file, or the body of a custom shape) to
 * one range in the file the user is editing, with a prefix and the original line number.
 */
export class ScopedDiagnostics extends Diagnostics {
  constructor(
    private readonly parent: Diagnostics,
    private readonly range: SourceRange,
    private readonly prefix: string,
    /** Source text the original ranges refer to, for line numbers. */
    private readonly source?: string,
    /** Codes whose warnings are not passed on (errors always are). */
    private readonly quiet?: ReadonlySet<string>,
  ) {
    super();
  }

  /** The problem is in another file or a custom shape's body: its suggestion's range would point there, so it is dropped (the message keeps the hint). */
  protected override add(d: Diagnostic): void {
    if (d.severity === "warning" && this.quiet?.has(d.code)) return;
    const line = this.source !== undefined ? ` (line ${this.source.slice(0, d.range.start).split("\n").length})` : "";
    const message = `${this.prefix}${d.message}${line}`;
    if (d.severity === "error") this.parent.error(d.code, message, this.range, null, d.help);
    else if (d.severity === "warning") this.parent.warning(d.code, message, this.range);
    else this.parent.hint(d.code, message, this.range);
  }
}
