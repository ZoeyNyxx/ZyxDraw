// Frontmatter at the top of a drawing or library (ZoeyNyxx/zyxd#12).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { VERSION, applyEdits, compile, deleteShape, inspect, moveShape, setProperty, type Diagnostic } from "../api.js";

const FM = "---\nname: shapes.demo\nversion: 1.2.0\nzyxd: 0.6\ndescription: Two boxes and a line.\nauthor: Someone\nlicense: MIT\ntags: [demo, \"two words\"]\n---\n";
const BODY = "canvas(width=200, height=100)\na is rect(x=10, y=10, width=40, height=20)\n";

/** Problems as `line code message`, 1-based lines. */
function problems(source: string, diagnostics: Diagnostic[] = compile(source).diagnostics): string[] {
  return diagnostics.map((d) => `${source.slice(0, d.range.start).split("\n").length} ${d.code} ${d.message}`);
}

describe("frontmatter", () => {
  it("is read, and the rest of the file compiles as without it", () => {
    const r = compile(FM + BODY);
    expect(r.diagnostics).toEqual([]);
    expect(r.frontmatter).toEqual({
      name: "shapes.demo",
      version: "1.2.0",
      zyxd: "0.6",
      description: "Two boxes and a line.",
      author: "Someone",
      license: "MIT",
      tags: ["demo", "two words"],
    });
    expect(r.scene.roots.map((s) => s.name)).toEqual(["a"]);
  });

  it("is optional: without it there is no frontmatter and nothing changes", () => {
    const r = compile(BODY);
    expect(r.frontmatter).toBeUndefined();
    expect(r.tree.frontmatter).toBeUndefined();
    expect(compile(FM + BODY).svg.replace(/  <(title|desc)>.*\n/g, "")).toBe(r.svg);
  });

  it("keeps line numbers: a problem after it is on its real line", () => {
    const src = FM + "a is rect(stroek=red)\n";
    expect(problems(src)).toEqual(["10 ZYX104 Unknown attribute `stroek` for `rect`. Did you mean `stroke`?"]);
  });

  it("reads lists written as `- item` lines, quoted text and comments", () => {
    const src = "---\n# about this file\ntags:\n  - one\n  - 'it''s two'\ntitle: \"Plan #1\" # the title\nauthor: Ann   # comment\n---\nrect()\n";
    const r = compile(src);
    expect(r.diagnostics).toEqual([]);
    expect(r.frontmatter).toEqual({ tags: ["one", "it's two"], title: "Plan #1", author: "Ann" });
  });

  it("only counts at the very top, after a byte order mark at most", () => {
    expect(compile("\n---\nname: x\n---\nrect()\n").frontmatter).toBeUndefined();
    expect(compile("﻿---\nname: x\n---\nrect()\n").frontmatter).toEqual({ name: "x" });
    expect(compile("---\r\nname: x\r\n---\r\nrect()\r\n").frontmatter).toEqual({ name: "x" });
  });

  it("keeps the ranges of keys and values", () => {
    const src = "---\nname: shapes.demo\n---\n";
    const e = compile(src).tree.frontmatter!.entries[0];
    expect(src.slice(e.keyRange.start, e.keyRange.end)).toBe("name");
    expect(src.slice(e.valueRange.start, e.valueRange.end)).toBe("shapes.demo");
    expect(compile(src).tree.frontmatter!.range).toEqual({ start: 0, end: src.length });
  });
});

describe("frontmatter problems", () => {
  it("a missing closing line is an error, and the Zyxd after it still works", () => {
    const src = "---\nname: x\nversion: 1.0.0\n\na is rect(x=10)\n";
    const r = compile(src);
    expect(problems(src, r.diagnostics)).toEqual(["1 ZYX016 Frontmatter is not closed: add a line with only `---` after it"]);
    expect(r.diagnostics[0].severity).toBe("error");
    expect(r.frontmatter).toEqual({ name: "x", version: "1.0.0" });
    expect(r.scene.roots.map((s) => s.name)).toEqual(["a"]);
  });

  it("an unknown key is ignored, a near miss of a known one gets a suggestion", () => {
    const src = "---\nreviewed-by: Bo\nverison: 1.0.0\nlicence: MIT\n---\n";
    const r = compile(src);
    expect(problems(src, r.diagnostics)).toEqual([
      "3 ZYX016 Unknown frontmatter key `verison`. Did you mean `version`?",
      "4 ZYX016 Unknown frontmatter key `licence`. Did you mean `license`?",
    ]);
    expect(r.diagnostics.every((d) => d.severity === "warning")).toBe(true);
    const s = r.diagnostics[0].suggestion!;
    expect([s.text, src.slice(s.range.start, s.range.end)]).toEqual(["version", "verison"]);
    expect(r.frontmatter!["reviewed-by"]).toBe("Bo");
  });

  it("a newer `zyxd` than this one is a warning that names both versions", () => {
    const src = "---\nzyxd: 99.1\n---\nrect()\n";
    const r = compile(src);
    expect(problems(src, r.diagnostics)).toEqual([`2 ZYX017 Needs Zyxd 99.1, this is ${VERSION}: some of it may not work until Zyxd is updated`]);
    expect(r.diagnostics[0].severity).toBe("warning");
    expect(compile(`---\nzyxd: ${VERSION}\n---\n`).diagnostics).toEqual([]);
    expect(compile("---\nzyxd: 0.1\n---\n").diagnostics).toEqual([]);
  });

  it("checks the values of known keys, as warnings", () => {
    const src = "---\nversion: 1.2\nzyxd: latest\nname: [a, b]\ntitle:\nauthor: Ann\nauthor: Bo\n---\n";
    expect(problems(src)).toEqual([
      "2 ZYX016 `version` is written as major.minor.patch, like `1.2.0`",
      "3 ZYX016 `zyxd` is the oldest Zyxd version this file needs, like `0.6`",
      "4 ZYX016 `name` takes one value, not a list",
      "5 ZYX016 `title` has no value",
      "7 ZYX016 `author` is already set on line 6: this one is ignored",
    ]);
    expect(compile(src).frontmatter!.author).toBe("Ann");
  });

  it("says what is wrong with a line it cannot read", () => {
    const src = "---\nname: x\n  nested: 1\njust words\n- item\ntitle: \"open\ntags: [a, b\n---\n";
    expect(problems(src)).toEqual([
      "3 ZYX016 Nested values are not supported in frontmatter: write `key: value` at the start of the line",
      "4 ZYX016 Not frontmatter: write `key: value`",
      "5 ZYX016 A list item needs a key on the line above it, like `tags:`",
      "6 ZYX016 Unclosed text: add the closing `\"`",
      "7 ZYX016 A list needs a closing `]`",
    ]);
  });
});

describe("frontmatter in the output", () => {
  it("a drawing's title and description become the SVG's <title> and <desc>", () => {
    const svg = compile("---\ntitle: Tom & Jerry's <plan>\ndescription: Who does what\n---\nrect()\n").svg.split("\n");
    expect(svg[1]).toBe("  <title>Tom &amp; Jerry&apos;s &lt;plan&gt;</title>");
    expect(svg[2]).toBe("  <desc>Who does what</desc>");
  });

  it("an editor's SVG (with metadata) has no <title>, which a browser would show as a tooltip", () => {
    expect(compile("---\ntitle: T\n---\nrect()\n", { metadata: true }).svg).not.toContain("<title>");
  });

  it("a library's gallery has no <title> or <desc>", () => {
    const lib = "---\ntitle: T\ndescription: D\n---\ncard is shape(width=40, height=20):\n  r is rect(width=100%, height=100%)\n";
    expect(compile(lib, { path: "cards.zyxdl" }).svg).not.toMatch(/<title>|<desc>/);
  });

  it("inspect lists it, or null", () => {
    const src = FM + BODY;
    expect(inspect(src, compile(src)).frontmatter).toEqual(compile(src).frontmatter);
    expect(inspect(BODY, compile(BODY)).frontmatter).toBeNull();
  });

  it("works in a library: its shapes import as usual", () => {
    const lib = "---\nname: cards\nversion: 1.0.0\n---\ncard is shape(width=40, height=20):\n  r is rect(width=100%, height=100%)\n";
    const drawing = "import card from cards\nc is card(x=10, y=10)\n";
    const r = compile(drawing, { path: "d.zyxd", libraries: new Map([["cards.zyxdl", lib]]) });
    expect(r.diagnostics).toEqual([]);
    expect(r.scene.roots.map((s) => s.name)).toEqual(["c"]);
  });
});

describe("edits leave the frontmatter alone", () => {
  const src = FM + BODY;
  const target = () => {
    const r = compile(src);
    return { source: src, scene: r.scene, tree: r.tree, diagnostics: r.diagnostics };
  };

  it("moving, deleting and setting an attribute", () => {
    for (const result of [moveShape(target(), "a", 50, 50), deleteShape(target(), "a"), setProperty(target(), "a", "fill", "red")]) {
      const text = applyEdits(src, result.edits);
      expect(text.startsWith(FM)).toBe(true);
      expect(compile(text).frontmatter).toEqual(compile(src).frontmatter);
    }
  });

  it("a new canvas goes after the frontmatter", () => {
    const s = FM + "a is rect(x=10)\n";
    const r = compile(s);
    const text = applyEdits(s, setProperty({ source: s, scene: r.scene, tree: r.tree, diagnostics: r.diagnostics }, null, "width", "300").edits);
    expect(text).toBe(FM + "canvas(width=300)\na is rect(x=10)\n");
  });
});

describe("VERSION", () => {
  it("matches package.json", () => {
    const pkg = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")) as { version: string };
    expect(VERSION).toBe(pkg.version);
  });
});
