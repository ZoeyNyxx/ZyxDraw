// The Shapes list (ZoeyNyxx/zyxd#17), its parts without DOM: folders from library names, a
// library's exported shapes with small drawings, sections, problems, compiling only when asked.
import { describe, expect, it } from "vitest";
import {
  BASIC_SHAPES, ShapeLibraries, readShapeDragData, shapeDragData, shapesTree, type ShapesFolder,
} from "../../src/editor/shapes.js";

const flat = (nodes: ShapesFolder[]): string[] => nodes.flatMap((n) => [`${n.key}${n.library ? "*" : ""}`, ...flat(n.children)]);

describe("shapesTree", () => {
  it("makes folders from library names, sorted, case ignored", () => {
    const tree = shapesTree(["cloud.aws", "Shapes.speech", "cloud.azure", "arrows", "cloud.aws"]);
    expect(flat(tree)).toEqual(["arrows*", "cloud", "cloud.aws*", "cloud.azure*", "Shapes", "Shapes.speech*"]);
    expect(tree[1].label).toBe("cloud");
    expect(tree[1].children.map((c) => c.label)).toEqual(["aws", "azure"]);
  });

  it("lets a library also be a folder", () => {
    const tree = shapesTree(["shapes", "shapes.speech"]);
    expect(tree).toHaveLength(1);
    expect(tree[0].library).toBe("shapes");
    expect(tree[0].children[0].library).toBe("shapes.speech");
  });
});

it("has the basic shapes, in order", () => {
  expect(BASIC_SHAPES.map((b) => b.shape)).toEqual(["rect", "circle", "ellipse", "line", "polyline", "polygon", "path", "text"]);
});

const LIB = `---
name: demo.cards
---
export card, badge, plain

## A card with a title.
## @name Card
## @section Boxes
## @hint Drag it, then type the title.
card is shape(label, color=#eef):
  box is rect(width=120, height=60, fill=color)
  title is text(label, x=10, y=30)

## @section Marks
badge is shape(size=20):
  dot is circle(r=size, fill=gold)

## Just a box, no section.
plain is shape():
  r is rect(width=30, height=30)

secret is shape():
  r is rect(width=10, height=10)

preview():
  card(label="First", color=#fee)
  card(label="Second")
`;

describe("a library's shapes", () => {
  const libs = new ShapeLibraries();
  libs.set([{ name: "demo.cards", text: LIB }]);
  const shapes = libs.shapes("demo.cards")!;
  const all = shapes.sections.flatMap((s) => s.shapes);

  it("lists only exported shapes", () => {
    expect(all.map((s) => s.shape).sort()).toEqual(["badge", "card", "plain"]);
  });

  it("groups them by @section: no section first, then in order of first use", () => {
    expect(shapes.sections.map((s) => [s.section, s.shapes.map((x) => x.shape)])).toEqual([
      [null, ["plain"]],
      ["Boxes", ["card"]],
      ["Marks", ["badge"]],
    ]);
  });

  it("takes @name and @hint, or the shape's name and the description's first line", () => {
    const card = all.find((s) => s.shape === "card")!;
    expect([card.title, card.hint]).toEqual(["Card", "Drag it, then type the title."]);
    const plain = all.find((s) => s.shape === "plain")!;
    expect([plain.title, plain.hint]).toEqual(["plain", "Just a box, no section."]);
    expect(all.find((s) => s.shape === "badge")!.hint).toBeNull();
  });

  it("draws the first preview() line, or the default values", () => {
    const card = all.find((s) => s.shape === "card")!;
    expect(card.placeholder).toBe(false);
    expect(card.svg).toContain("First");
    expect(card.svg).not.toContain("Second");
    expect(card.svg).toContain("#fee");
    const badge = all.find((s) => s.shape === "badge")!;
    expect(badge.placeholder).toBe(true);
    expect(badge.svg).toMatch(/^<svg [^>]*width="48" height="48" viewBox="[-\d.]+ [-\d.]+ 48 48"/); // r=20, and 4 of room around
    expect(badge.svg).toContain("gold");
  });

  it("has no problems", () => {
    expect(shapes.problems).toEqual([]);
  });
});

describe("compiling", () => {
  it("compiles a library only when asked, once, until its text changes", () => {
    const libs = new ShapeLibraries();
    libs.set([{ name: "demo.cards", text: LIB }, { name: "other", text: "export a\na is shape():\n  r is rect()\n" }]);
    expect(libs.compiled).toBe(0);
    expect(libs.isCompiled("demo.cards")).toBe(false);
    libs.shapes("demo.cards");
    libs.shapes("demo.cards");
    expect(libs.compiled).toBe(1);
    expect(libs.isCompiled("other")).toBe(false);
    // Same text: kept. New text: compiled again when next asked for.
    libs.set([{ name: "demo.cards", text: LIB }, { name: "other", text: "export b\nb is shape():\n  r is rect()\n" }]);
    expect(libs.isCompiled("demo.cards")).toBe(true);
    libs.set([{ name: "demo.cards", text: LIB.replace("First", "Primero") }]);
    expect(libs.isCompiled("demo.cards")).toBe(false);
    expect(libs.shapes("demo.cards")!.sections[1].shapes[0].svg).toContain("Primero");
    expect(libs.compiled).toBe(2);
    expect(libs.shapes("gone")).toBeNull();
  });

  it("imports other libraries the host gave", () => {
    const libs = new ShapeLibraries();
    libs.set([
      { name: "demo.base", text: "export box\nbox is shape():\n  r is rect(width=50, height=20, fill=teal)\n" },
      { name: "demo.more", text: "import box from demo.base\nexport double\ndouble is shape():\n  a is box()\n  b is box(y=30)\n" },
    ]);
    const more = libs.shapes("demo.more")!;
    expect(more.problems).toEqual([]);
    expect(more.sections[0].shapes[0].svg).toContain("teal");
  });

  it("marks a library with problems, and still draws the shapes that work", () => {
    const libs = new ShapeLibraries();
    libs.set([{ name: "broken", text: "export good, bad\ngood is shape():\n  r is rect(width=20, height=20)\nbad is shape():\n  x is nosuchshape()\n" }]);
    const shapes = libs.shapes("broken")!;
    expect(shapes.problems.length).toBeGreaterThan(0);
    expect(shapes.problems.every((p) => p.severity === "error")).toBe(true);
    const good = shapes.sections[0].shapes.find((s) => s.shape === "good")!;
    expect(good.svg).toContain("<rect");
  });

  it("lists 300 shapes", () => {
    const defs = Array.from({ length: 300 }, (_, i) => `s${i} is shape():\n  r is rect(width=${10 + (i % 30)}, height=20)\n`).join("");
    const text = `export ${Array.from({ length: 300 }, (_, i) => `s${i}`).join(", ")}\n${defs}`;
    const libs = new ShapeLibraries();
    libs.set([{ name: "big", text }]);
    const start = performance.now();
    const shapes = libs.shapes("big")!;
    const ms = performance.now() - start;
    const listed = shapes.sections.flatMap((s) => s.shapes);
    expect(listed).toHaveLength(300);
    expect(listed.every((s) => s.svg !== null)).toBe(true);
    expect(ms).toBeLessThan(5000); // about 0.1 s today
  });
});

it("carries a shape in drag data", () => {
  expect(readShapeDragData(shapeDragData({ library: "demo.cards", shape: "card" }))).toEqual({ library: "demo.cards", shape: "card" });
  expect(readShapeDragData(shapeDragData({ library: null, shape: "rect" }))).toEqual({ library: null, shape: "rect" });
  expect(readShapeDragData("rect")).toBeNull();
  expect(readShapeDragData('{"shape":3}')).toBeNull();
});
