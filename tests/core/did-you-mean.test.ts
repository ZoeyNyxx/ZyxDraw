// "Did you mean" for misspelled names (ZoeyNyxx/zyxd#7): each kind of name, the cases with no
// suggestion, where the suggestion points, and problems from other files.
import { describe, expect, it } from "vitest";
import { distance } from "../../src/suggest.js";
import { closest, compile, compileWithImports, type Diagnostic } from "../api.js";

/** The one problem of a drawing (it must have exactly one). */
function only(source: string): Diagnostic {
  const { diagnostics } = compile(source);
  expect(diagnostics, JSON.stringify(diagnostics.map((d) => d.message))).toHaveLength(1);
  return diagnostics[0];
}

/** The suggested text and the source text it replaces. */
function fix(source: string, d: Diagnostic): [string, string] | null {
  return d.suggestion ? [d.suggestion.text, source.slice(d.suggestion.range.start, d.suggestion.range.end)] : null;
}

describe("closest", () => {
  it("finds one letter added, missing, changed or two swapped", () => {
    const names = ["database", "service", "queue"];
    expect(closest("databse", names)).toBe("database");
    expect(closest("dattabase", names)).toBe("database");
    expect(closest("databaze", names)).toBe("database");
    expect(closest("srevice", names)).toBe("service");
    expect(distance("srevice", "service")).toBe(1);
  });

  it("ignores case", () => {
    expect(closest("Database", ["database"])).toBe("database");
    expect(closest("Fill", ["fill", "stroke"])).toBe("fill");
  });

  it("suggests nothing when nothing is close, or two names are equally close", () => {
    expect(closest("elephant", ["database", "service"])).toBeNull();
    expect(closest("box3", ["box1", "box2"])).toBeNull();
    expect(closest("ab", ["ac"])).toBeNull(); // short words need an exact match but for case
    expect(closest("Ab", ["ab"])).toBe("ab");
  });

  it("never suggests the word itself", () => {
    expect(closest("api", ["api"])).toBeNull();
  });
});

describe("did you mean, in problems", () => {
  it("a shape in right-of=, from=, to= (ZYX201), pointing at the name only", () => {
    const src = "api is rect(x=10, y=10, width=40, height=40)\ndb is rect(right-of=apii 60, y=10, width=40, height=40)";
    const d = only(src);
    expect(d.code).toBe("ZYX201");
    expect(d.message).toBe("Unknown shape `apii`. Did you mean `api`?");
    expect(fix(src, d)).toEqual(["api", "apii"]);
  });

  it("a part inside a group (`a.b`)", () => {
    const src = "g is group():\n  sky is rect(x=0, y=0, width=10, height=10)\nline(from=g.skky, to=g)";
    const d = only(src);
    expect(d.message).toContain("Did you mean `g.sky`?");
    expect(fix(src, d)).toEqual(["g.sky", "g.skky"]);
  });

  it("a shape type (ZYX101), also a custom shape", () => {
    const src = "box is rectt(x=10, y=10, width=40, height=40)";
    const d = only(src);
    expect(d.code).toBe("ZYX101");
    expect(d.message).toBe("Unknown shape type `rectt`. Did you mean `rect`?");
    expect(fix(src, d)).toEqual(["rect", "rectt"]);
    const custom = "card is shape():\n  r is rect(width=10, height=10)\nc is crad(x=0, y=0)";
    expect(only(custom).suggestion?.text).toBe("card");
  });

  it("an attribute (ZYX104)", () => {
    const src = "box is rect(x=10, y=10, width=40, height=40, stroek=red)";
    const d = only(src);
    expect(d.code).toBe("ZYX104");
    expect(d.message).toBe("Unknown attribute `stroek` for `rect`. Did you mean `stroke`?");
    expect(fix(src, d)).toEqual(["stroke", "stroek"]);
    // Nothing close: a rect has no `color` (it has `fill` and `stroke`).
    expect(only("box is rect(x=0, y=0, width=10, height=10, colour=red)").suggestion).toBeUndefined();
  });

  it("a custom shape's parameter", () => {
    const src = "card is shape(label=\"\"):\n  t is text(label, x=0, y=10)\nc is card(lable=\"Hi\")";
    expect(only(src).suggestion?.text).toBe("label");
  });

  it("a style (ZYX110) and a clip (ZYX121)", () => {
    const style = "primary is style(fill=gold)\nbox is rect(x=0, y=0, width=10, height=10, style=primray)";
    const d = only(style);
    expect(d.code).toBe("ZYX110");
    expect(fix(style, d)).toEqual(["primary", "primray"]);
    const clip = "round is clip():\n  circle(cx=5, cy=5, r=5)\nbox is rect(x=0, y=0, width=10, height=10, clip-path=rond)";
    expect(only(clip).message).toBe("Unknown clip `rond`. Did you mean `round`?");
  });

  it("a value of a fixed list (`arrow=ends`)", () => {
    const src = "a is rect(x=0, y=0, width=10, height=10)\nb is rect(x=50, y=0, width=10, height=10)\nline(from=a, to=b, arrow=ends)";
    const d = only(src);
    expect(d.code).toBe("ZYX106");
    expect(fix(src, d)).toEqual(["end", "ends"]);
  });

  it("a misspelled gradient or pattern in fill: a warning, since the drawing still draws", () => {
    const src = "hatch is pattern(color=gray)\nbox is rect(x=0, y=0, width=10, height=10, fill=hatchh)";
    const d = only(src);
    expect(d.severity).toBe("warning");
    expect(d.message).toBe("`hatchh` is not a color, gradient or pattern. Did you mean `hatch`?");
    expect(fix(src, d)).toEqual(["hatch", "hatchh"]);
  });

  it("no warning for a real color near a gradient's name, or a name near nothing", () => {
    expect(compile("red2 is gradient(from=red, to=blue)\nbox is rect(x=0, y=0, width=10, height=10, fill=red)").diagnostics).toEqual([]);
    expect(compile("box is rect(x=0, y=0, width=10, height=10, fill=Gold)").diagnostics).toEqual([]);
  });

  it("keeps the longer hint when nothing is close", () => {
    const d = only("box is elephant(x=0)");
    expect(d.suggestion).toBeUndefined();
    expect(d.message).toContain("define it with");
  });
});

describe("did you mean, with libraries", () => {
  const lib = "service is shape():\n  r is rect(width=10, height=10)\nhidden is shape():\n  r is rect(width=10, height=10)\nexport service\n";
  const read = (p: string) => Promise.resolve(p === "lib.zyxdl" ? lib : null);

  it("an imported name that the library does not have", async () => {
    const src = "import servise from lib";
    const { diagnostics } = await compileWithImports(src, read, { path: "d.zyxd" });
    expect(diagnostics[0].message).toBe("`servise` is not defined in `lib`. Did you mean `service`?");
    expect(fix(src, diagnostics[0])).toEqual(["service", "servise"]);
  });

  it("no suggestion for a name the library has but does not export", async () => {
    const { diagnostics } = await compileWithImports("import hidden from lib", read, { path: "d.zyxd" });
    expect(diagnostics[0].suggestion).toBeUndefined();
    expect(diagnostics[0].message).not.toContain("Did you mean");
  });

  it("a problem inside a custom shape keeps the hint in words, without a suggestion pointing elsewhere", () => {
    const src = "card is shape():\n  r is rect(width=10, height=10, strok=red)\nc is card()";
    const d = compile(src).diagnostics.find((x) => x.code === "ZYX104")!;
    expect(d.message).toContain("Did you mean `stroke`?");
    if (d.suggestion) expect(src.slice(d.suggestion.range.start, d.suggestion.range.end)).toBe("strok");
  });
});
