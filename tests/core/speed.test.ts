/**
 * Speed checks for the compiler (text to SVG).
 *
 * The limits are about 10 times the times measured on 2026-12-01, so a slow machine still passes
 * and only a real slowdown fails. The growth test checks the shape of the curve instead, and does
 * not depend on the machine: a drawing 4 times bigger must take about 4 times longer, not 16.
 * Times are the median of several runs, after a warm-up.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { compile, loadLibraries } from "../api.js";

const EXAMPLES = resolve("examples");
/** Stand-ins for the libraries the examples import, such as `shapes.speech`. */
const LIBRARY = resolve("tests/fixtures/libraries");
/** The large example, written by the same script as `systemDesign` and timed on its own. */
const LARGE = "19_large_system_design.zyxd";

/** Median time of `runs` calls, in milliseconds, after two warm-up calls. */
function medianMs(fn: () => void, runs = 5): number {
  fn();
  fn();
  const times: number[] = [];
  for (let i = 0; i < runs; i++) {
    const start = performance.now();
    fn();
    times.push(performance.now() - start);
  }
  times.sort((a, b) => a - b);
  return times[Math.floor(runs / 2)];
}

/**
 * A large system-design drawing: services (a custom shape with a box, a name and a port) in
 * layers of 50, rows placed with `right-of`, and connectors with arrows, some with labels.
 * For n services: about 3n shapes and 1.3n connectors.
 */
function systemDesign(services: number): string {
  const perLayer = 50;
  const columns = 10;
  const ref = (i: number) => `region${Math.floor(i / perLayer)}.s${i}`;
  const out = [
    "canvas(width=4000, height=4000)",
    "box is style(fill=#e8f0fe, stroke=#1a73e8, stroke-width=1.5)",
    "wire is style(stroke=#5f6368, stroke-width=1)",
    'service is shape(name="svc", color=#e8f0fe):',
    "  body is rect(width=120, height=50, rx=6, style=box, fill=color)",
    "  title is text(name, x=10, y=30, font-size=12)",
    "  port is circle(cx=120, cy=25, r=3, fill=#1a73e8)",
  ];
  for (let layer = 0; layer * perLayer < services; layer++) {
    out.push(`region${layer} is layer():`);
    for (let k = 0; k < perLayer && layer * perLayer + k < services; k++) {
      const i = layer * perLayer + k;
      const y = layer * 700 + Math.floor(k / columns) * 120 + 20;
      const x = k % columns === 0 ? "x=20" : `right-of=s${i - 1} 40`;
      out.push(`  s${i} is service(name="service ${i}", ${x}, y=${y})`);
    }
  }
  out.push("links is layer():");
  for (let i = 1; i < services; i++) {
    out.push(`  line(from=${ref(i - 1)}, to=${ref(i)}, arrow=end, style=wire)`);
    if (i % 3 === 0) out.push(`  line(from=${ref(i)}, to=${ref(Math.floor(i / 2))}, arrow=end, label="calls", style=wire)`);
  }
  return out.join("\n") + "\n";
}

/** Reads an import from the examples folder, then from the stand-in libraries. */
async function readLibrary(path: string): Promise<string | null> {
  for (const dir of [EXAMPLES, LIBRARY]) {
    const file = join(dir, path);
    if (existsSync(file)) return readFileSync(file, "utf8");
  }
  return null;
}

describe("speed", () => {
  it("compiles every example in under 100 ms (about 7 ms today), except the large one", async () => {
    const files = readdirSync(EXAMPLES).filter((f) => f.endsWith(".zyxd") && f !== LARGE);
    expect(files.length).toBeGreaterThan(0);
    const slow: string[] = [];
    for (const file of files) {
      const source = readFileSync(join(EXAMPLES, file), "utf8");
      const libraries = await loadLibraries(source, file, readLibrary);
      const ms = medianMs(() => compile(source, { path: file, libraries, metadata: true }));
      if (ms > 100) slow.push(`${file}: ${ms.toFixed(1)} ms`);
    }
    expect(slow).toEqual([]);
  }, 60_000);

  it(`compiles ${LARGE} (1,000 services, 1,332 connectors) in under 1.5 s (about 0.16 s today)`, () => {
    const source = readFileSync(join(EXAMPLES, LARGE), "utf8");
    // Its straight connectors cross rows of services: layout hints (ZYX303), and no other problems.
    expect(compile(source).diagnostics.filter((d) => d.severity !== "hint")).toEqual([]);
    const ms = medianMs(() => compile(source, { metadata: true }), 3);
    expect(ms).toBeLessThan(1500);
  }, 60_000);

  it("takes about 4 times longer for a drawing 4 times bigger, not 16 times", () => {
    const small = systemDesign(250);
    const big = systemDesign(1000);
    // Timed in turns, small then big, so both see the same load from other test files running at
    // the same time; the median of the pairs' ratios ignores a pair hit by a pause.
    const time = (source: string) => {
      const start = performance.now();
      compile(source, { metadata: true });
      return performance.now() - start;
    };
    time(small);
    time(big);
    const ratios: number[] = [];
    for (let i = 0; i < 7; i++) ratios.push(time(big) / time(small));
    ratios.sort((a, b) => a - b);
    const ratio = ratios[3];
    // Straight-line growth gives about 4. Growth with the square of the size would give 16.
    expect(ratio).toBeLessThan(8);
  }, 60_000);
});
