// Layout hints (ZoeyNyxx/zyxd#9): likely mistakes that are not errors, and the usual overlaps
// that must give none.
import { describe, expect, it } from "vitest";
import { Code, compile } from "../api.js";

const hints = (source: string) => compile(source).diagnostics.filter((d) => d.severity === "hint");
const messages = (source: string) => hints(source).map((d) => `${d.code} ${d.message}`);

describe("text spilling out of its shape (ZYX301)", () => {
  it("a long text on a small box", () => {
    const src = "card is rect(x=20, y=20, width=80, height=40)\nlabel is text(\"A very long label for this box\", x=60, y=45, align=middle)";
    const [h] = hints(src);
    expect(h.code).toBe(Code.TextSpills);
    expect(h.message).toMatch(/^Text `label` spills out of `card` by \d+ px$/);
    expect(src.slice(h.range.start, h.range.end)).toBe("label");
  });

  it("a long label in a custom shape: points at the use", () => {
    const src = 'card is shape(label=""):\n  box is rect(width=80, height=40)\n  t is text(label, x=50%, y=25, align=middle)\napi is card(label="A label far too long for it", x=20, y=20)';
    const [h] = hints(src);
    expect(h.message).toMatch(/^The text in `api` spills out of its shape by \d+ px: make it wider or the text shorter$/);
    expect(src.slice(h.range.start, h.range.end)).toBe("api");
  });

  it("none for a text that fits, a text on a background, a text beside a box, or a rotated text", () => {
    expect(hints("card is rect(x=20, y=20, width=200, height=40)\nt is text(\"Fits\", x=120, y=45, align=middle)")).toEqual([]);
    // A label crossing the edge of a large background is on purpose.
    expect(hints("back is rect(x=0, y=0, width=400, height=300)\nt is text(\"At the edge of the background\", x=380, y=150)")).toEqual([]);
    expect(hints("card is rect(x=20, y=20, width=80, height=40)\nt is text(\"Beside\", x=110, y=45)")).toEqual([]);
    expect(hints("card is rect(x=20, y=20, width=80, height=40, rotate=20)\nt is text(\"A very long label for this box\", x=60, y=45, align=middle, rotate=20)")).toEqual([]);
  });

  it("none for a text in a speech bubble's body, although its tip overlaps the text", () => {
    const src = 'say is shape(label):\n  tip is polygon(points="40,25 0,80 60,25")\n  body is rect(width=160, height=50)\n  words is text(label, x=80, y=30, align=middle)\nhi is say(label="Hello there", x=20, y=20)';
    expect(hints(src)).toEqual([]);
  });
});

describe("a shape outside the canvas (ZYX302)", () => {
  it("a shape entirely outside a fixed canvas", () => {
    expect(messages("canvas(width=400, height=300)\nlost is rect(x=500, y=20, width=50, height=50)")).toEqual([
      "ZYX302 `lost` is outside the canvas (400 × 300), so it does not show: it is at x 500, y 20",
    ]);
  });

  it("only the outermost shape: a group outside, not each of its parts", () => {
    const src = "canvas(width=400, height=300)\ng is group(x=600, y=0):\n  a is rect(x=0, y=0, width=10, height=10)\n  b is rect(x=20, y=0, width=10, height=10)";
    expect(messages(src)).toEqual([expect.stringMatching(/^ZYX302 `g` is outside/)]);
  });

  it("none for a shape partly outside, an infinite canvas, or a hidden shape", () => {
    expect(hints("canvas(width=400, height=300)\nbleed is rect(x=-20, y=-20, width=440, height=340)")).toEqual([]);
    expect(hints("canvas(infinite)\nfar is rect(x=5000, y=5000, width=50, height=50)")).toEqual([]);
    expect(hints("canvas(width=400, height=300)\nlost is rect(x=500, y=20, width=50, height=50, display=none)")).toEqual([]);
  });
});

describe("a connector through a shape (ZYX303)", () => {
  const row = "a is rect(x=0, y=0, width=40, height=40)\nmid is rect(x=100, y=0, width=40, height=40)\nb is rect(x=200, y=0, width=40, height=40)\n";

  it("a line running through a shape it does not join", () => {
    const src = `${row}line(from=a, to=b)`;
    const [h] = hints(src);
    expect(h.code).toBe(Code.LineThroughShape);
    expect(h.message).toBe("The line from `a` to `b` runs through `mid`: move a shape, or route the line around");
    expect(src.slice(h.range.start, h.range.end)).toBe("line");
  });

  it("none when the line goes around, over a background, or over a text", () => {
    expect(hints(`${row.replace("y=0, width=40, height=40)\nb", "y=100, width=40, height=40)\nb")}line(from=a, to=b)`)).toEqual([]);
    expect(hints(`back is rect(x=-10, y=-10, width=300, height=60)\na is rect(x=0, y=0, width=40, height=40)\nb is rect(x=200, y=0, width=40, height=40)\nline(from=a, to=b)`)).toEqual([]);
    expect(hints(`a is rect(x=0, y=0, width=40, height=40)\nt is text("Over the line", x=120, y=25)\nb is rect(x=200, y=0, width=40, height=40)\nline(from=a, to=b)`)).toEqual([]);
  });

  it("none for a line inside a group with the shapes it joins", () => {
    const src = "g is group(x=10, y=10, width=300, height=80):\n  a is rect(x=0, y=0, width=40, height=40)\n  b is rect(x=200, y=0, width=40, height=40)\n  line(from=a, to=b)";
    expect(hints(src)).toEqual([]);
  });
});

describe("hints in general", () => {
  it("are never errors, and are not given for a library's gallery", () => {
    for (const d of hints("canvas(width=400, height=300)\nlost is rect(x=500, y=20, width=50, height=50)")) expect(d.severity).toBe("hint");
    const lib = 'card is shape():\n  box is rect(width=40, height=20)\n  t is text("A long label that spills", x=0, y=15)\npreview():\n  card()\n';
    expect(compile(lib, { path: "lib.zyxdl" }).diagnostics.filter((d) => d.severity === "hint")).toEqual([]);
  });
});
