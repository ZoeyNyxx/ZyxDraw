// A drawing's structure as data (ZoeyNyxx/zyxd#8): what `zyxd inspect` prints.
import { describe, expect, it } from "vitest";
import { INSPECT_FORMAT, compile, inspect, problemsOf } from "../api.js";

const of = (source: string) => inspect(source, compile(source));

const DRAWING = `canvas(width=400, height=300)
card is shape(label=""):
  box is rect(width=100, height=40, fill=white, stroke=black)
  t is text(label, x=50, y=25, align=middle)

back is layer():
  sky is rect(x=0, y=0, width=400, height=100, fill=lightblue)
g is group(x=50, y=150):
  a is rect(x=10, y=10, width=60, height=30)
  b is rect(right-of=a 20, y=10, width=60, height=30)
api is card(label="API", x=250, y=150)
title is text("Hello", x=20, y=30)
line(from=g.a, to=api, label="calls")
`;

describe("inspect", () => {
  const data = of(DRAWING);
  const shape = (path: string) => data.shapes.find((s) => s.path === path)!;

  it("says its format, the frame and the problem counts", () => {
    expect(data.format).toBe(INSPECT_FORMAT);
    expect(data.frame).toEqual({ x: 0, y: 0, width: 400, height: 300, infinite: false });
    expect(data.errors).toBe(0);
    expect(data.warnings).toBe(0);
    // The line from g.a to api runs through g.b: a layout hint (ZYX303), listed with the problems.
    expect(data.hints).toBe(1);
    expect(data.problems).toEqual([expect.objectContaining({ severity: "hint", code: "ZYX303", line: 13 })]);
  });

  it("lists shapes in drawing order with their boxes in drawing coordinates", () => {
    // An unnamed shape's path counts every shape made before it, parts of custom shapes too.
    expect(data.shapes.map((s) => s.path)).toEqual(["back", "back.sky", "g", "g.a", "g.b", "api", "title", "line#10"]);
    // Inside the group at (50, 150): a at (10, 10) is at (60, 160) in the drawing; b is 20 to its right.
    expect(shape("g.a").box).toEqual({ x: 60, y: 160, width: 60, height: 30 });
    expect(shape("g.b").box).toEqual({ x: 140, y: 160, width: 60, height: 30 });
    expect(shape("g.a")).toMatchObject({ name: "a", type: "rect", parent: "g", layer: null, hidden: false, line: 9 });
  });

  it("gives the layer a shape is in", () => {
    expect(shape("back.sky")).toMatchObject({ parent: "back", layer: "back" });
    expect(shape("back")).toMatchObject({ type: "group", layer: null });
  });

  it("lists a custom shape's use with its text values, not its parts", () => {
    expect(shape("api")).toMatchObject({ type: "group", uses: "card", args: { label: "API" } });
    // The box holds all its parts: the text reaches below the 40 high rectangle.
    expect(shape("api").box).toEqual({ x: 250, y: 150, width: 100, height: 44.2 });
    expect(data.shapes.some((s) => s.path.startsWith("api."))).toBe(false);
  });

  it("gives a text's words", () => {
    expect(shape("title").text).toBe("Hello");
  });

  it("lists connectors with what they join, their label and ends", () => {
    expect(data.connectors).toEqual([
      { path: "line#10", name: null, from: "g.a", to: "api", label: "calls", start: { x: 120, y: 174.59 }, end: { x: 250, y: 172.79 }, line: 13 },
    ]);
    // The same ends as the SVG's line, rounded to 2 decimals.
    expect(compile(DRAWING).svg).toContain('<line x1="120" y1="174.586" x2="250" y2="172.79"');
  });

  it("matches the SVG for a shape at the top level", () => {
    const svg = compile(DRAWING).svg;
    expect(svg).toContain('x="0" y="0" width="400" height="100"'); // back.sky
    expect(shape("back.sky").box).toEqual({ x: 0, y: 0, width: 400, height: 100 });
  });

  it("gives the box around a rotated shape", () => {
    const d = of("canvas(width=200, height=200)\nr is rect(x=50, y=90, width=100, height=20, rotate=90)");
    // Turned a quarter around its center (100, 100): 20 wide and 100 high.
    expect(d.shapes[0].box).toEqual({ x: 90, y: 50, width: 20, height: 100 });
  });

  it("marks hidden shapes, also inside a hidden group", () => {
    const d = of("g is group(display=none):\n  a is rect(x=0, y=0, width=10, height=10)\nb is rect(x=20, y=0, width=10, height=10)");
    expect(d.shapes.map((s) => [s.path, s.hidden])).toEqual([
      ["g", true],
      ["g.a", true],
      ["b", false],
    ]);
  });

  it("gives an infinite canvas's frame, sized to the content", () => {
    const d = of("canvas(infinite)\na is rect(x=100, y=100, width=50, height=50)");
    expect(d.frame.infinite).toBe(true);
    expect(d.frame.x).toBeLessThan(100);
    expect(d.shapes[0].box).toEqual({ x: 100, y: 100, width: 50, height: 50 });
  });

  it("lists problems as check --json does", () => {
    const src = "api is rect(x=0, y=0, width=10, height=10)\nline(from=apii, to=api)";
    const d = of(src);
    expect(d.errors).toBe(1);
    expect(d.problems).toEqual(problemsOf(src, compile(src).diagnostics));
    expect(d.problems[0].suggestion?.text).toBe("api");
  });

  it("is the same every time for the same drawing", () => {
    expect(JSON.stringify(of(DRAWING))).toBe(JSON.stringify(of(DRAWING)));
  });
});
