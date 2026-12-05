// The `zyxd` command: check, render, --json, exit codes, library lookup.
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { main, type CheckResult } from "../../src/cli.js";
import { compile, formatProblems, problemsOf } from "../../src/index.js";

const dir = mkdtempSync(join(tmpdir(), "zyxd-cli-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

function file(name: string, text: string): string {
  const p = join(dir, name);
  mkdirSync(join(p, ".."), { recursive: true });
  writeFileSync(p, text);
  return p;
}

async function run(...argv: string[]): Promise<{ code: number; out: string; err: string }> {
  let out = "";
  let err = "";
  const code = await main(argv, (s) => (out += s + "\n"), (s) => (err += s + "\n"));
  return { code, out, err };
}

const GOOD = "canvas(width=200, height=100)\nbox is rect(x=10, y=10, width=80, height=40, fill=gold)\n";
const BAD = "canvas(width=200, height=100)\nbox is rect(x=10, y=10, width=80\nline(from=box, to=nobody)\n";

describe("zyxd check", () => {
  it("passes a good drawing with exit code 0", async () => {
    const r = await run("check", file("good.zyxd", GOOD));
    expect(r.code).toBe(0);
    expect(r.out).toContain("0 errors, 0 warnings");
  });

  it("lists problems as file:line:column with exit code 1", async () => {
    const f = file("bad.zyxd", BAD);
    const r = await run("check", f);
    expect(r.code).toBe(1);
    expect(r.out).toContain(`${f}:2:`);
    expect(r.out).toContain("ZYX001");
    expect(r.out).toMatch(/2 errors/);
  });

  it("prints JSON with 1-based positions", async () => {
    const r = await run("check", file("bad.zyxd", BAD), "--json");
    const json = JSON.parse(r.out) as CheckResult;
    expect(json.errors).toBe(2);
    const unknown = json.problems.find((p) => p.message.includes("nobody"));
    // Points at `to=nobody`: line(from=box, to=nobody)
    expect(unknown).toMatchObject({ severity: "error", line: 3, column: 16 });
  });

  it("inspect prints the shapes, boxes and connectors as JSON, exit code 0 (ZoeyNyxx/zyxd#8)", async () => {
    const r = await run("inspect", file("good.zyxd", GOOD));
    expect(r.code).toBe(0);
    const json = JSON.parse(r.out) as { format: string; shapes: { name: string; box: unknown }[] };
    expect(json.format).toBe("zyxd-inspect/0");
    expect(json.shapes).toEqual([expect.objectContaining({ name: "box", box: { x: 10, y: 10, width: 80, height: 40 } })]);
  });

  it("inspect: exit code 1 with errors, and 2 for a missing file or -o", async () => {
    expect((await run("inspect", file("bad.zyxd", BAD))).code).toBe(1);
    expect((await run("inspect", join(dir, "nothing.zyxd"))).code).toBe(2);
    expect((await run("inspect", file("good.zyxd", GOOD), "-o", "x.svg")).code).toBe(2);
  });

  it("counts layout hints, which never change the exit code (ZoeyNyxx/zyxd#9)", async () => {
    const f = file("hint.zyxd", "canvas(width=200, height=100)\nlost is rect(x=500, y=10, width=20, height=20)\n");
    const r = await run("check", f);
    expect(r.code).toBe(0);
    expect(r.out).toContain(`${f}:2:1: hint ZYX302:`);
    expect(r.out).toContain("0 errors, 0 warnings, 1 hint");
    const json = JSON.parse((await run("check", f, "--json")).out) as CheckResult;
    expect(json).toMatchObject({ errors: 0, warnings: 0, hints: 1 });
  });

  it("prints the same text as an editor's Copy problems (formatProblems, ZoeyNyxx/zyxd#11)", async () => {
    // An error, a warning (canvas not first) and a hint (a shape outside the canvas).
    const src = "lost is rect(x=500, y=10, width=20, height=20)\ncanvas(width=200, height=100)\nline(from=lost, to=nobody)\n";
    const f = file("all.zyxd", src);
    const r = await run("check", f);
    const text = formatProblems(f, problemsOf(src, compile(src).diagnostics));
    expect(r.out).toBe(text + "\n");
    expect(text).toMatch(/: error ZYX\d+: /);
    expect(text).toMatch(/: warning ZYX\d+: /);
    expect(text).toMatch(/: hint ZYX302: /);
    expect(text.split("\n").at(-1)).toBe("1 error, 1 warning, 1 hint");
  });

  it("formatProblems: one line per problem, then the count", () => {
    const problem = { severity: "error" as const, code: "ZYX112", message: "Bad canvas", line: 1, column: 8, endLine: 1, endColumn: 12 };
    expect(formatProblems("a.zyxd", [problem])).toBe("a.zyxd:1:8: error ZYX112: Bad canvas\n1 error, 0 warnings");
    expect(formatProblems("a.zyxd", [])).toBe("0 errors, 0 warnings");
  });

  it("gives a misspelled name's likely fix in JSON (ZoeyNyxx/zyxd#7)", async () => {
    const src = "canvas(width=200, height=100)\napi is rect(x=10, y=10, width=40, height=40)\nline(from=apii, to=api)\n";
    const json = JSON.parse((await run("check", file("typo.zyxd", src), "--json")).out) as CheckResult;
    expect(json.problems[0].message).toBe("Unknown shape `apii`. Did you mean `api`?");
    // `apii` in line(from=apii, to=api): line 3, columns 11 to 15.
    expect(json.problems[0].suggestion).toEqual({ text: "api", line: 3, column: 11, endLine: 3, endColumn: 15 });
  });
});

/** Width and height from a PNG's header. */
function pngSize(path: string): { width: number; height: number } {
  const b = readFileSync(path);
  expect(b.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a"); // the PNG signature
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
}

const hasResvg = await import("@resvg/resvg-js").then(() => true, () => false);

// Each test runs the command, which loads the image library: over 5 s while other test files run.
describe("zyxd preview (ZoeyNyxx/zyxd#10)", { timeout: 30_000 }, () => {
  it.skipIf(!hasResvg)("writes a PNG at twice the size, or at --scale", async () => {
    const f = file("good.zyxd", GOOD);
    const out = join(dir, "good.png");
    const r = await run("preview", f, "-o", out);
    expect(r.code).toBe(0);
    expect(r.out).toContain(`0 errors, 0 warnings. Wrote ${out}`);
    expect(pngSize(out)).toEqual({ width: 400, height: 200 }); // canvas 200 × 100
    expect((await run("preview", f, "-o", out, "--scale", "1", "--background", "none")).code).toBe(0);
    expect(pngSize(out)).toEqual({ width: 200, height: 100 });
  });

  it.skipIf(!hasResvg)("still writes the PNG of a drawing with errors, with exit code 1", async () => {
    const out = join(dir, "bad.png");
    expect((await run("preview", file("bad.zyxd", BAD), "-o", out)).code).toBe(1);
    expect(existsSync(out)).toBe(true);
  });

  it("says how to install the image library when it is missing", async () => {
    let err = "";
    const code = await main(["preview", file("good.zyxd", GOOD), "-o", join(dir, "x.png")], () => {}, (s) => (err += s), () => Promise.resolve(null));
    expect(code).toBe(2);
    expect(err).toContain("npm install @resvg/resvg-js");
  });

  it("refuses a missing -o, a wrong --scale, and preview options on other commands", async () => {
    const f = file("good.zyxd", GOOD);
    expect((await run("preview", f)).code).toBe(2);
    expect((await run("preview", f, "-o", join(dir, "x.png"), "--scale", "0")).code).toBe(2);
    expect((await run("preview", f, "-o", join(dir, "x.png"), "--scale", "20")).code).toBe(2);
    expect((await run("check", f, "--scale", "2")).code).toBe(2);
  });
});

describe("zyxd render", () => {
  it("writes the SVG", async () => {
    const out = join(dir, "good.svg");
    const r = await run("render", file("good.zyxd", GOOD), "-o", out);
    expect(r.code).toBe(0);
    expect(readFileSync(out, "utf8")).toMatch(/^<svg[\s\S]*fill="gold"[\s\S]*<\/svg>\s*$/);
  });

  it("still writes what it can draw when there are errors", async () => {
    const out = join(dir, "bad.svg");
    const r = await run("render", file("bad.zyxd", BAD), "-o", out);
    expect(r.code).toBe(1);
    expect(existsSync(out)).toBe(true);
  });
});

describe("imports", () => {
  const lib = 'card is shape(label):\n    body is rect(width=100, height=40, fill=pink)\n    t is text(label, x=50, y=25, align=middle)\n';
  const drawing = 'import card from shapes.cards\ncanvas(width=200, height=100)\na is card(label="Hi", x=10, y=10)\n';

  it("finds a library next to the drawing", async () => {
    file("near/shapes/cards.zyxdl", lib);
    const r = await run("check", file("near/d.zyxd", drawing));
    expect(r.out).toContain("0 errors");
    expect(r.code).toBe(0);
  });

  it("finds a library in --library", async () => {
    file("libs/shapes/cards.zyxdl", lib);
    const d = file("far/d.zyxd", drawing);
    expect((await run("check", d)).code).toBe(1);
    const r = await run("check", d, "--library", join(dir, "libs"));
    expect(r.out).toContain("0 errors");
    expect(r.code).toBe(0);
  });
});

describe("usage", () => {
  it("exit code 2 for a wrong command, a missing -o or a missing file", async () => {
    expect((await run("draw", "x.zyxd")).code).toBe(2);
    expect((await run("render", file("good.zyxd", GOOD))).code).toBe(2);
    expect((await run("check", join(dir, "missing.zyxd"))).code).toBe(2);
    expect((await run()).code).toBe(2);
  });

  it("prints the version from package.json", async () => {
    const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
    expect((await run("--version")).out.trim()).toBe(pkg.version);
  });
});
