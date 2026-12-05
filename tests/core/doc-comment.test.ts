// Doc comments above custom shapes (ZoeyNyxx/zyxd#13).
import { describe, expect, it } from "vitest";
import { compile, propertySheet, type DocComment, type Diagnostic, type Statement } from "../api.js";

const SAY = `## A rounded bubble with a pointed tail.
## @hint Set tip-x and tip-y to aim the tail.
## @section Bubbles
## @name Speech bubble
## @tags comic, talk
## @param tip-x Where the tip is, from the middle of the bubble
##   (negative is left).
## @param label The words in the bubble.
say is shape(label, width=160, tip-x=-50, tip-y=60):
  body is rect(width=100%, height=60, radius=16)
  words is text(label, x=50%, y=20, align=middle)
`;

function doc(source: string, name = "say"): DocComment | undefined {
  return compile(source).tree.statements.find((s: Statement) => s.kind === "shapeDef" && s.name === name)?.doc;
}

function problems(source: string, diagnostics: Diagnostic[] = compile(source).diagnostics): string[] {
  return diagnostics.map((d) => `${source.slice(0, d.range.start).split("\n").length} ${d.code} ${d.message}`);
}

describe("doc comments", () => {
  it("read the description and every tag", () => {
    expect(compile(SAY).diagnostics).toEqual([]);
    const d = doc(SAY)!;
    expect(d.description).toBe("A rounded bubble with a pointed tail.");
    expect(d.hint).toBe("Set tip-x and tip-y to aim the tail.");
    expect(d.section).toBe("Bubbles");
    expect(d.name).toBe("Speech bubble");
    expect(d.tags).toEqual(["comic", "talk"]);
    expect(d.params).toEqual({ "tip-x": "Where the tip is, from the middle of the bubble (negative is left).", label: "The words in the bubble." });
    expect(SAY.slice(d.range.start, d.range.end).startsWith("A rounded")).toBe(true);
  });

  it("a description can have paragraphs, split by an empty `##` line", () => {
    expect(doc("## One line\n## and more.\n##\n## Second part.\nsay is shape():\n  r is rect()\n")!.description).toBe("One line and more.\nSecond part.");
  });

  it("are optional: no `##`, a blank line between, or plain `#` comments give no doc comment", () => {
    expect(doc("say is shape():\n  r is rect()\n")).toBeUndefined();
    expect(doc("## Far away\n\nsay is shape():\n  r is rect()\n")).toBeUndefined();
    expect(doc("# Plain comment\nsay is shape():\n  r is rect()\n")).toBeUndefined();
  });

  it("only belong to a custom shape's definition", () => {
    const r = compile("## @hint Not a shape definition\nbox is rect(x=1)\n");
    expect(r.diagnostics).toEqual([]);
    expect(r.tree.statements[0].doc).toBeUndefined();
  });

  it("only the `##` lines right above count", () => {
    const d = doc("## Old text\n# a plain comment\n## Right above.\nsay is shape():\n  r is rect()\n")!;
    expect(d.description).toBe("Right above.");
  });

  it("change nothing in the drawing", () => {
    const plain = SAY.split("\n").filter((l) => !l.startsWith("##")).join("\n") + "s is say(label=\"Hi\", x=10, y=10)\n";
    const documented = SAY + "s is say(label=\"Hi\", x=10, y=10)\n";
    expect(compile(documented).svg).toBe(compile(plain).svg);
  });

  it("other `@` words are left alone", () => {
    const src = "## @example say(label=\"Hi\")\nsay is shape(label):\n  t is text(label)\n";
    expect(compile(src).diagnostics).toEqual([]);
    expect(doc(src)!.description).toBe("");
  });
});

describe("doc comment problems", () => {
  it("a misspelled tag gets a suggestion", () => {
    const src = "## @hnit Aim the tail.\nsay is shape():\n  r is rect()\n";
    const r = compile(src);
    expect(problems(src, r.diagnostics)).toEqual(["1 ZYX018 Unknown doc comment tag `@hnit`. Did you mean `@hint`?"]);
    expect(r.diagnostics[0].severity).toBe("warning");
    const s = r.diagnostics[0].suggestion!;
    expect([s.text, src.slice(s.range.start, s.range.end)]).toEqual(["@hint", "@hnit"]);
  });

  it("`@param` must name a parameter of the shape", () => {
    const src = "## @param lable The words.\n## @param\nsay is shape(label, width=10):\n  t is text(label)\n";
    expect(problems(src)).toEqual([
      "1 ZYX018 `lable` is not a parameter of this shape (parameters: `label`, `width`). Did you mean `label`?",
      "2 ZYX018 `@param` needs a parameter name and its text: `## @param label The words to show`",
    ]);
  });

  it("a tag twice, or without text, is a warning", () => {
    const src = "## @hint One.\n## @hint Two.\n## @section\nsay is shape():\n  r is rect()\n";
    expect(problems(src)).toEqual(["2 ZYX018 `@hint` is written twice: this one is ignored", "3 ZYX018 `@section` has no text"]);
    expect(doc(src)!.hint).toBe("One.");
  });
});

describe("doc comments where shapes are used", () => {
  const LIB = "## A card.\n## @hint Drag it.\n## @param title The heading.\n## @hnit oops\ncard is shape(title, width=80):\n  t is text(title)\n";
  const DRAWING = 'import card from cards\nc is card(title="Hi", x=10, y=10)\n';
  const libraries = new Map([["cards.zyxdl", LIB]]);

  it("a use of an imported shape carries its doc comment", () => {
    const r = compile(DRAWING, { path: "d.zyxd", libraries });
    const c = r.scene.roots.find((s) => s.name === "c")!;
    expect(c.doc?.hint).toBe("Drag it.");
  });

  it("a library's doc comment warnings stay in the library, not on the drawing's import line", () => {
    expect(compile(DRAWING, { path: "d.zyxd", libraries }).diagnostics).toEqual([]);
    expect(problems(LIB, compile(LIB, { path: "cards.zyxdl" }).diagnostics)).toEqual(["4 ZYX018 Unknown doc comment tag `@hnit`. Did you mean `@hint`?"]);
  });

  it("a library's frontmatter warnings stay in the library too, but a too-new `zyxd` is passed on", () => {
    const lib = "---\nverison: 1.0.0\nzyxd: 99\n---\n" + LIB.split("\n").filter((l) => !l.includes("@hnit")).join("\n");
    const r = compile(DRAWING, { path: "d.zyxd", libraries: new Map([["cards.zyxdl", lib]]) });
    expect(r.diagnostics.map((d) => d.code)).toEqual(["ZYX017"]);
  });

  it("the Attributes show a parameter's `@param` text", () => {
    const r = compile(DRAWING, { path: "d.zyxd", libraries });
    const sheet = propertySheet({ source: DRAWING, scene: r.scene, tree: r.tree, diagnostics: r.diagnostics }, "c")!;
    expect(sheet.fields.find((f) => f.name === "title")?.help).toBe("The heading.");
    expect(sheet.fields.find((f) => f.name === "width")?.help).toBeUndefined();
  });

  it("a library's gallery lists each shape's doc comment", () => {
    const r = compile(LIB, { path: "cards.zyxdl" });
    expect(r.scene.gallery?.defs[0].doc?.description).toBe("A card.");
  });
});
