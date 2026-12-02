// A soft shadow as one attribute (issue #5): `shadow=yes`, `no` or a size in pixels.
import { describe, expect, it } from "vitest";
import { applyEdits, compile, propertySheet, setProperty } from "../api.js";

const CANVAS = "canvas(width=400, height=300)\n";

function svg(src: string) {
  const r = compile(CANVAS + src);
  return { svg: r.svg, problems: r.diagnostics.map((d) => `${d.code} ${d.message}`) };
}

const filters = (s: string) => (s.match(/<filter /g) ?? []).length;

describe("shadow", () => {
  it("`yes` is size 4: one filter of SVG 1.1 parts, used by the shape", () => {
    const r = svg("rect(width=40, height=20, shadow=yes)\n");
    expect(r.problems).toEqual([]);
    expect(r.svg).toContain('<filter id="shadow" filterUnits="userSpaceOnUse" x="-50%" y="-50%" width="200%" height="200%">');
    expect(r.svg).toContain('<feGaussianBlur in="SourceAlpha" stdDeviation="2" />');
    expect(r.svg).toContain('<feOffset dx="1" dy="2" />');
    expect(r.svg).toContain('<feFuncA type="linear" slope="0.3" />');
    expect(r.svg).toContain('<feMergeNode in="SourceGraphic" />');
    expect(r.svg).toContain('filter="url(#shadow)"');
    // Only SVG 1.1 filter parts.
    expect(r.svg).not.toContain("feDropShadow");
  });

  it("writes one filter per size, shared by every shape of that size", () => {
    const r = svg("rect(width=4, height=4, shadow=yes)\nrect(width=4, height=4, shadow=4)\ncircle(r=3, shadow=8)\ncircle(r=3, shadow=2.5)\n");
    expect(r.problems).toEqual([]);
    expect(filters(r.svg)).toBe(3);
    expect(r.svg.match(/filter="url\(#shadow\)"/g)).toHaveLength(2);
    expect(r.svg).toContain('<filter id="shadow-8"');
    expect(r.svg).toContain('<filter id="shadow-2_5"');
    expect(r.svg).toContain('filter="url(#shadow-2_5)"');
  });

  it("`no`, 0 or nothing: no filter at all", () => {
    for (const src of ["rect(width=4, height=4, shadow=no)\n", "rect(width=4, height=4, shadow=0)\n", "rect(width=4, height=4)\n", 'rect(width=4, height=4, shadow="no")\n']) {
      const r = svg(src);
      expect(r.problems).toEqual([]);
      expect(r.svg).not.toContain("filter");
    }
  });

  it("works on lines, text, groups, custom shapes and styles", () => {
    const src = [
      "lifted is style(shadow=yes)",
      "card is shape(label):",
      "  rect(width=60, height=30, fill=white)",
      "  text(label, x=4, y=4)",
      "line(x1=0, y1=10, x2=100, y2=10, shadow=yes)",
      'text("Hi", x=10, y=40, shadow=2)',
      "g is group(x=10, y=60, shadow=yes):",
      "  rect(width=10, height=10)",
      'c is card(label="A", x=100, y=60, shadow=yes)',
      "s is rect(x=200, width=10, height=10, style=lifted)",
      "",
    ].join("\n");
    const r = svg(src);
    expect(r.problems).toEqual([]);
    expect(r.svg).toMatch(/<line [^>]*filter="url\(#shadow\)"/);
    expect(r.svg).toMatch(/<text [^>]*filter="url\(#shadow-2\)"/);
    expect(r.svg.match(/<g [^>]*filter="url\(#shadow\)"/g)).toHaveLength(2);
    expect(r.svg).toMatch(/<rect x="200"[^>]*filter="url\(#shadow\)"/);
    // A group casts one shadow: its parts have none of their own.
    expect(r.svg.match(/filter="/g)).toHaveLength(5);
  });

  it("reports mistakes", () => {
    expect(svg("rect(width=10, shadow=big)\n").problems[0]).toMatch(/ZYX106 `shadow` must be `yes`, `no` or a size in pixels/);
    expect(svg("rect(width=10, shadow=-2)\n").problems[0]).toMatch(/ZYX107/);
    expect(svg("rect(width=10, shadow=10%)\n").problems[0]).toMatch(/ZYX108/);
    expect(svg("rect(width=10, shadow=2 3)\n").problems[0]).toMatch(/takes one value/);
  });

  it("is in the Attributes, under Fill and stroke, and can be set there", () => {
    const source = CANVAS + "a is rect(width=10, height=10)\n";
    const r = compile(source);
    const target = { source, scene: r.scene, tree: r.tree, diagnostics: r.diagnostics };
    const field = propertySheet(target, "a")!.fields.find((f) => f.name === "shadow")!;
    expect(field.section).toBe("Fill and stroke");
    expect(field.placeholder).toBe("no");
    expect(field.options).toEqual(["yes", "no"]);
    const text = applyEdits(source, setProperty(target, "a", "shadow", "yes").edits);
    expect(text).toContain("a is rect(width=10, height=10, shadow=yes)");
  });
});
