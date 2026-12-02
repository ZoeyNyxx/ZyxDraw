/** Small helpers shared by the drawing area and the Attributes. */
import type { CompileResult } from "../compile.js";

/** Edits need exact source ranges, so they are off while the text has syntax errors. */
export function hasSyntaxErrors(result: CompileResult): boolean {
  return result.diagnostics.some((d) => d.severity === "error" && d.code.startsWith("ZYX0"));
}

let colorCtx: CanvasRenderingContext2D | null = null;

/** A CSS color as `#rrggbb` (for a color picker), or null for none, gradients and unknown names. */
export function colorToHex(color: string): string | null {
  if (!color || color === "none" || color === "transparent") return null;
  if (/^#[0-9a-f]{6}$/i.test(color)) return color.toLowerCase();
  colorCtx ??= document.createElement("canvas").getContext("2d");
  const ctx = colorCtx;
  if (!ctx) return null;
  // An unknown color leaves the previous one: two different starting colors tell it apart.
  const read = (start: string) => {
    ctx.fillStyle = start;
    ctx.fillStyle = color;
    return String(ctx.fillStyle);
  };
  const a = read("#000001");
  if (a !== read("#000002")) return null;
  return /^#[0-9a-f]{6}$/i.test(a) ? a : null;
}
