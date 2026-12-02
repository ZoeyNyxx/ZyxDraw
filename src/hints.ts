/**
 * Layout hints (ZoeyNyxx/zyxd#9): things a drawing does that are almost always mistakes, although
 * the text is correct. They are hints, never errors: the drawing draws as written. Most overlaps
 * are on purpose (text on a box, shapes in a group), so there is no general "overlap" hint.
 *
 *   ZYX301  a text mostly inside a shape, but crossing its edge
 *   ZYX302  a shape entirely outside a fixed-size canvas
 *   ZYX303  a connector (a line with `from` / `to`) running through a shape it does not join
 */
import { drawingBoxes, lineEnds, type DrawingBox } from "./bounds.js";
import { Code, type Diagnostics } from "./diagnostics.js";
import { allShapes } from "./edit/edit.js";
import { isHiddenInDrawing } from "./edit/visibility.js";
import type { Scene } from "./layout/layout.js";
import type { Shape } from "./resolve/resolve.js";
import type { SourceRange } from "./syntax/ast.js";
import { shapeTransform } from "./transform.js";

/** Shapes that enclose an area: what a text can sit on and a line can run through. */
const AREA_TYPES = new Set(["rect", "circle", "ellipse", "polygon", "path"]);
/**
 * A text may cross an edge sideways by this part of its width (at least 2 px) before it counts:
 * outside a browser, text width is estimated and can be off by a few pixels.
 */
const SPILL_X = 0.05;
/** The shape a text sits in is at most this many times the text's area: bigger is a background or a region, which labels cross on purpose. */
const HOME_AREA = 40;
/** And up or down by this part of its height: a text's box includes the space between lines. */
const SPILL_Y = 0.25;

const code = (s: string) => `\`${s}\``;
const round = (n: number) => Math.round(n);

/** Adds the layout hints of a laid-out drawing to `diags`. */
export function layoutHints(scene: Scene, diags: Diagnostics): void {
  const { box, point } = drawingBoxes(scene);
  const order = allShapes(scene);
  const index = new Map(order.map((s, i) => [s.id, i]));
  const visible = order.filter((s) => !isHiddenInDrawing(s));
  /** Where a problem points: the shape's name, or its type (for a part of a custom shape: the use). */
  const at = (s: Shape): SourceRange => s.source.nameRange ?? s.source.keywordRange;
  /** A custom shape's use, for one of its parts; the shape itself otherwise. */
  const owner = (s: Shape): Shape => {
    let o = s;
    while (o.generated && o.parent) o = o.parent;
    return o;
  };
  const area = (b: DrawingBox) => b.w * b.h;
  /** Rotated or scaled, itself or a group around it: its outer box does not show what overlaps. */
  const turned = (s: Shape) => {
    for (let o: Shape | null = s; o; o = o.parent) if (shapeTransform(o)) return true;
    return false;
  };

  /** Shapes in drawing order, so the hints are the same every time. */
  const byOrder = (set: Set<Shape>) => [...set].sort((p, q) => index.get(p.id)! - index.get(q.id)!);

  textSpills();
  outsideCanvas();
  linesThroughShapes();

  function textSpills(): void {
    const areas = new Grid<Shape>();
    for (const s of visible) {
      const b = AREA_TYPES.has(s.type) && !turned(s) ? box(s) : null;
      if (b) areas.add(s, b);
    }
    for (const t of visible) {
      if (t.type !== "text" || t.attrs.has("along") || turned(t)) continue;
      const tb = box(t);
      if (!tb || area(tb) === 0) continue;
      // How far the text reaches out of a box: sideways and up or down, less what is allowed.
      const reach = (b: DrawingBox) => ({
        sideways: Math.max(b.x - tb.x, tb.x + tb.w - (b.x + b.w)) - Math.max(2, tb.w * SPILL_X),
        upDown: Math.max(b.y - tb.y, tb.y + tb.h - (b.y + b.h)) - tb.h * SPILL_Y,
      });
      // The text's shape: drawn before it, not much bigger, holding its middle or at least half of
      // it; of those, the one holding the largest part (the smaller one on a near tie). A text
      // that one of them holds whole (like a speech bubble's body, under its tip) is fine.
      let home: { s: Shape; b: DrawingBox; part: number } | null = null;
      let fits = false;
      for (const s of byOrder(areas.near(tb))) {
        if (index.get(s.id)! > index.get(t.id)!) continue;
        const b = box(s);
        if (!b || area(b) === 0 || area(b) > area(tb) * HOME_AREA) continue;
        const w = Math.min(tb.x + tb.w, b.x + b.w) - Math.max(tb.x, b.x);
        const h = Math.min(tb.y + tb.h, b.y + b.h) - Math.max(tb.y, b.y);
        const part = w > 0 && h > 0 ? (w * h) / area(tb) : 0;
        const middle = holds(b, { x: tb.x + tb.w / 2, y: tb.y + tb.h / 2 }, 0);
        if (part < 0.5 && !middle) continue;
        const r = reach(b);
        if (r.sideways <= 0 && r.upDown <= 0) fits = true;
        if (!home || part > home.part + 0.02 || (part >= home.part - 0.02 && area(b) < area(home.b))) home = { s, b, part };
      }
      if (!home || fits) continue;
      const { sideways, upDown } = reach(home.b);
      const by = Math.max(sideways, upDown);
      const use = owner(t);
      const message =
        use !== t
          ? `The text in ${code(use.path)} spills out of its shape by ${round(by)} px: make it wider or the text shorter`
          : `${t.name ? `Text ${code(t.name)}` : "This text"} spills out of ${code(owner(home.s).path)} by ${round(by)} px`;
      diags.hint(Code.TextSpills, message, at(use));
    }
  }

  function outsideCanvas(): void {
    const f = scene.frame;
    if (f.infinite) return;
    const out = (s: Shape) => {
      const b = box(s);
      // Fully beyond an edge: a flat shape lying on an edge is still on the canvas.
      return !!b && (b.x > f.x + f.width || b.y > f.y + f.height || b.x + b.w < f.x || b.y + b.h < f.y);
    };
    for (const s of visible) {
      if (s.generated || s.layer || !out(s)) continue;
      // Only the outermost shape that is outside: its parts are outside with it.
      let parentOut = false;
      for (let p = s.parent; p; p = p.parent) if (!p.layer && out(p)) parentOut = true;
      if (parentOut) continue;
      const b = box(s)!;
      diags.hint(
        Code.OutsideCanvas,
        `${s.name ? code(s.path) : `This ${s.type}`} is outside the canvas (${round(f.width)} × ${round(f.height)}), so it does not show: it is at x ${round(b.x)}, y ${round(b.y)}`,
        at(s),
      );
    }
  }

  function linesThroughShapes(): void {
    // What a line can run through: shapes with an area, and uses of custom shapes (not their parts).
    const solid = new Grid<Shape>();
    for (const s of visible) {
      const b = !s.generated && (AREA_TYPES.has(s.type) || (s.type === "group" && !!s.instanceOf)) ? box(s) : null;
      if (b) solid.add(s, b);
    }
    for (const line of visible) {
      if (line.type !== "line" || line.generated || (!line.attrs.has("from") && !line.attrs.has("to"))) continue;
      const ends = lineEnds(scene, line, point);
      if (!ends) continue;
      const [a, b] = ends;
      const crossed: string[] = [];
      const span = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) };
      for (const s of byOrder(solid.near(span))) {
        const sb = box(s);
        if (!sb || sb.w < 6 || sb.h < 6) continue;
        // A shape holding an end is one the line joins, a group around it, or a background.
        if (holds(sb, a, 1) || holds(sb, b, 1)) continue;
        if (crosses(a, b, { x: sb.x + 2, y: sb.y + 2, w: sb.w - 4, h: sb.h - 4 })) crossed.push(code(s.path));
      }
      if (crossed.length === 0) continue;
      const from = line.attrs.get("from");
      const to = line.attrs.get("to");
      const what =
        from?.value.t === "ref" && to?.value.t === "ref" ? `The line from ${code(from.value.path)} to ${code(to.value.path)}` : line.name ? `The line ${code(line.name)}` : "This line";
      const list = crossed.length > 3 ? `${crossed.slice(0, 3).join(", ")} and ${crossed.length - 3} more` : crossed.join(", ");
      diags.hint(Code.LineThroughShape, `${what} runs through ${list}: move a shape, or route the line around`, at(line));
    }
  }
}

/**
 * Boxes in square cells, to find the shapes near a place without looking at every shape: a
 * drawing with thousands of shapes stays fast. A box larger than many cells is kept aside and
 * always returned.
 */
class Grid<T> {
  private readonly cells = new Map<string, T[]>();
  private readonly large: T[] = [];
  private readonly size = 200;

  add(item: T, b: DrawingBox): void {
    const [x0, y0, x1, y1] = this.range(b);
    if ((x1 - x0 + 1) * (y1 - y0 + 1) > 400) {
      this.large.push(item);
      return;
    }
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        const key = `${x},${y}`;
        const list = this.cells.get(key);
        if (list) list.push(item);
        else this.cells.set(key, [item]);
      }
    }
  }

  /** The items whose cells meet box `b` (a superset of the ones whose boxes meet it). */
  near(b: DrawingBox): Set<T> {
    const out = new Set<T>(this.large);
    const [x0, y0, x1, y1] = this.range(b);
    if ((x1 - x0 + 1) * (y1 - y0 + 1) > 2500) {
      for (const list of this.cells.values()) for (const item of list) out.add(item);
      return out;
    }
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (const item of this.cells.get(`${x},${y}`) ?? []) out.add(item);
    return out;
  }

  private range(b: DrawingBox): [number, number, number, number] {
    const s = this.size;
    return [Math.floor(b.x / s), Math.floor(b.y / s), Math.floor((b.x + b.w) / s), Math.floor((b.y + b.h) / s)];
  }
}

/** Whether box `b`, grown by `pad` on every side, holds point `p`. */
function holds(b: DrawingBox, p: { x: number; y: number }, pad: number): boolean {
  return p.x >= b.x - pad && p.x <= b.x + b.w + pad && p.y >= b.y - pad && p.y <= b.y + b.h + pad;
}

/** Whether the segment from `a` to `b` passes through the inside of box `r` (Liang-Barsky). */
function crosses(a: { x: number; y: number }, b: { x: number; y: number }, r: DrawingBox): boolean {
  if (r.w <= 0 || r.h <= 0) return false;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  let t0 = 0;
  let t1 = 1;
  const edges: [number, number][] = [
    [-dx, a.x - r.x],
    [dx, r.x + r.w - a.x],
    [-dy, a.y - r.y],
    [dy, r.y + r.h - a.y],
  ];
  for (const [p, q] of edges) {
    if (p === 0) {
      if (q < 0) return false;
      continue;
    }
    const t = q / p;
    if (p < 0) t0 = Math.max(t0, t);
    else t1 = Math.min(t1, t);
    if (t0 > t1) return false;
  }
  return t1 - t0 > 1e-9;
}
