// A custom shape used more than once: an edit in the drawing area changes only the line of the
// use that was edited. The definition and the other uses stay as they are. To change every use,
// edit the definition in the text.
import { describe, expect, it } from "vitest";
import { applyEdits, compile, duplicateShapes, movePoint, moveShape, setProperty, type EditResult } from "../api.js";

const DEFINITION = [
  "canvas(width=400, height=200)",
  "win is shape(color=#c25a24):",
  "  frame is rect(width=40, height=30, fill=color)",
  '  sill is path(d="M 0 30 L 40 30", stroke=black)',
];
const W1 = "w1 is win(x=10, y=10)";
const W2 = "w2 is win(x=200, y=10)";
const SOURCE = [...DEFINITION, W1, W2].join("\n") + "\n";

function target(source: string) {
  const r = compile(source);
  return { source, scene: r.scene, tree: r.tree, diagnostics: r.diagnostics };
}

/** Runs an edit on SOURCE and returns the new text, which must still compile cleanly. */
function edit(op: (t: ReturnType<typeof target>) => EditResult): { text: string; result: EditResult } {
  const result = op(target(SOURCE));
  const text = applyEdits(SOURCE, result.edits);
  expect(compile(text).diagnostics.filter((d) => d.severity === "error")).toEqual([]);
  return { text, result };
}

/** The definition and `w2` are unchanged; returns the line of `w1`. */
function onlyW1Changed(text: string): string {
  const lines = text.split("\n");
  expect(lines.slice(0, DEFINITION.length)).toEqual(DEFINITION);
  expect(lines).toContain(W2);
  const w1 = lines.find((l) => l.startsWith("w1 is win("));
  expect(w1).toBeDefined();
  return w1!;
}

describe("editing one use of a custom shape", () => {
  it("moving it changes only its own line", () => {
    const { text } = edit((t) => moveShape(t, "w1", 50, 60));
    expect(onlyW1Changed(text)).toBe("w1 is win(x=50, y=60)");
  });

  it("moving one of its parts moves that use, not the part in the definition", () => {
    const { text } = edit((t) => moveShape(t, "w1.frame", 30, 10));
    expect(onlyW1Changed(text)).toBe("w1 is win(x=30, y=10)");
  });

  it("a parameter set in the Attributes is written on that use only", () => {
    const { text } = edit((t) => setProperty(t, "w1", "color", "#3366cc"));
    expect(onlyW1Changed(text)).toBe("w1 is win(x=10, y=10, color=#3366cc)");
  });

  it("an attribute set on one of its parts is written on that use only", () => {
    const { text } = edit((t) => setProperty(t, "w1.frame", "opacity", "0.5"));
    expect(text).not.toBe(SOURCE);
    expect(onlyW1Changed(text)).toContain("opacity=0.5");
  });

  it("the points of a path inside it cannot be dragged", () => {
    const { text, result } = edit((t) => movePoint(t, "w1.sill", 1, 5, 5));
    expect(result.edits).toEqual([]);
    expect(text).toBe(SOURCE);
  });

  it("duplicating it adds a new use and leaves the others alone", () => {
    const { text } = edit((t) => duplicateShapes(t, ["w1"]));
    const lines = text.split("\n");
    expect(lines.slice(0, DEFINITION.length)).toEqual(DEFINITION);
    expect(lines).toContain(W1);
    expect(lines).toContain(W2);
    expect(lines.filter((l) => / is win\(/.test(l))).toHaveLength(3);
  });

  it("editing the definition in the text changes every use", () => {
    const changed = SOURCE.replace("shape(color=#c25a24)", "shape(color=#3366cc)");
    const svg = compile(changed).svg;
    expect(svg.match(/#3366cc/g)).toHaveLength(2);
    expect(svg).not.toContain("#c25a24");
  });
});
