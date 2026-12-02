// Patterns for fills (issue #4): hatching, a cross-hatch, a grid or dots, used like a color.
import { describe, expect, it } from "vitest";
import { compile, definitionAt, parse, Diagnostics } from "../api.js";

const CANVAS = "canvas(width=400, height=300)\n";

function svg(src: string) {
  const r = compile(CANVAS + src);
  return { svg: r.svg, problems: r.diagnostics.map((d) => `${d.code} ${d.message}`) };
}

describe("patterns", () => {
  it("writes hatching by default: lines 8 px apart, turned 45 degrees, black", () => {
    const r = svg("hatch is pattern()\nrect(width=40, height=20, fill=hatch)\n");
    expect(r.problems).toEqual([]);
    expect(r.svg).toContain('<pattern id="hatch" patternUnits="userSpaceOnUse" width="8" height="8" patternTransform="rotate(45)">');
    expect(r.svg).toContain('<line x1="0" y1="4" x2="8" y2="4" stroke="black" stroke-width="1" />');
    expect(r.svg).toContain('fill="url(#hatch)"');
  });

  it("draws each type with its own defaults", () => {
    const tile = (type: string) => svg(`p is pattern(type=${type}, gap=10)\nrect(width=40, height=20, fill=p)\n`).svg;
    const lines = (s: string) => (s.match(/<line /g) ?? []).length;
    expect(lines(tile("lines"))).toBe(1);
    expect(lines(tile("cross"))).toBe(2);
    expect(tile("cross")).toContain("rotate(45)");
    expect(lines(tile("grid"))).toBe(2);
    expect(tile("grid")).not.toContain("patternTransform");
    expect(tile("dots")).toContain('<circle cx="5" cy="5" r="2" fill="black" />');
    expect(tile("dots")).not.toContain("patternTransform");
  });

  it("takes color, background, gap, size and angle", () => {
    const r = svg("p is pattern(color=red, background=#eee, gap=12, size=3, angle=90)\nrect(width=40, height=20, fill=p)\n");
    expect(r.problems).toEqual([]);
    expect(r.svg).toContain('width="12" height="12" patternTransform="rotate(90)"');
    expect(r.svg).toContain('<rect width="12" height="12" fill="#eee" />');
    expect(r.svg).toContain('stroke="red" stroke-width="3"');
    // A whole turn is no turn.
    expect(svg("p is pattern(angle=360)\nrect(width=4, height=2, fill=p)\n").svg).not.toContain("patternTransform");
  });

  it("works for stroke, canvas background, styles and custom shapes; unused patterns are left out", () => {
    const src = [
      "canvas(width=400, height=300, background=paper)",
      "paper is pattern(type=grid, color=#ccc)",
      "hatch is pattern(color=gray)",
      "unused is pattern(type=dots)",
      "hatched is style(fill=hatch)",
      "blob is shape(color=black):",
      "  circle(r=5, fill=color)",
      "a is rect(width=10, height=10, style=hatched, stroke=paper)",
      "b is blob(color=hatch)",
      "",
    ].join("\n");
    const r = compile(src);
    expect(r.diagnostics).toEqual([]);
    expect(r.svg).toContain('<rect width="400" height="300" fill="url(#paper)" />');
    expect(r.svg).toContain('fill="url(#hatch)" stroke="url(#paper)"');
    expect(r.svg).toContain('<circle cx="5" cy="5" r="5" fill="url(#hatch)"');
    expect(r.svg).not.toContain("unused");
    expect(r.svg.match(/<pattern id="hatch"/g)).toHaveLength(1);
  });

  it("is written next to gradients in the same defs", () => {
    const r = svg("sky is gradient(from=white, to=blue)\nhatch is pattern()\nrect(width=10, height=10, fill=sky, stroke=hatch)\n");
    expect(r.problems).toEqual([]);
    expect(r.svg.match(/<defs>/g)).toHaveLength(1);
    expect(r.svg).toContain('<linearGradient id="sky"');
    expect(r.svg).toContain('<pattern id="hatch"');
  });

  it("is exported and imported by a library, and used by its custom shapes", () => {
    const lib = "hatch is pattern(color=gray)\nwall is shape():\n  rect(width=20, height=10, fill=hatch)\n";
    const opts = { path: "main.zyxd", libraries: new Map([["walls.zyxdl", lib]]) };
    const imported = compile(CANVAS + "import hatch, wall from walls\nrect(width=4, height=4, fill=hatch)\nwall()\n", opts);
    expect(imported.diagnostics).toEqual([]);
    expect(imported.svg.match(/<pattern id="hatch"/g)).toHaveLength(1);
    expect(imported.svg.match(/fill="url\(#hatch\)"/g)).toHaveLength(2);
    // Only the shape imported: it still finds the pattern of its own file.
    const shapeOnly = compile(CANVAS + "import wall from walls\nwall()\n", opts);
    expect(shapeOnly.diagnostics).toEqual([]);
    expect(shapeOnly.svg).toContain('<pattern id="hatch"');
  });

  it("reports mistakes", () => {
    expect(svg("pattern(type=lines)\n").problems[0]).toMatch(/ZYX130 A pattern needs a name/);
    expect(svg("p is pattern(type=stripes)\n").problems[0]).toMatch(/ZYX106 `type` must be one of: lines, cross, grid, dots/);
    expect(svg("p is pattern(gap=0)\n").problems[0]).toMatch(/ZYX130 `gap` of a pattern must be more than 0/);
    expect(svg("p is pattern(size=0)\n").problems[0]).toMatch(/ZYX130 `size` of a pattern must be more than 0/);
    expect(svg("p is pattern(size=-1)\n").problems[0]).toMatch(/ZYX107/);
    expect(svg("p is pattern(width=3)\n").problems[0]).toMatch(/ZYX104 Unknown attribute `width` for `pattern`/);
    expect(svg("p is pattern(gap=4, gap=5)\n").problems[0]).toMatch(/ZYX105|is set twice/);
    expect(svg("p is pattern():\n  rect(width=2)\n").problems[0]).toMatch(/ZYX111 A pattern cannot have children/);
    expect(svg("pattern is rect(width=1)\n").problems[0]).toMatch(/ZYX014/);
  });

  it("links a pattern name to its definition", () => {
    const src = "hatch is pattern()\nrect(width=1, height=1, fill=hatch)\n";
    const tree = parse(src, new Diagnostics());
    const link = definitionAt(tree, src.lastIndexOf("hatch") + 1);
    expect(link?.target).toEqual({ file: null, range: { start: 0, end: 5 } });
  });
});
