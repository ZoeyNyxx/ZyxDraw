// The online demo (ZoeyNyxx/zyxd#6): its examples draw cleanly, and share links keep the text.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { compile } from "../../src/index.js";
import { EXAMPLES, exampleFromHash } from "../../site/src/examples-list.js";
import { decodeShare, encodeShare } from "../../site/src/share.js";

const root = new URL("../../", import.meta.url);

describe("demo examples", () => {
  it.each(EXAMPLES.map((e) => [e.title, e.file]))("%s draws with no problems", (_title, file) => {
    const text = readFileSync(new URL(file, root), "utf8");
    expect(text).not.toMatch(/^[ \t]*import\b/m); // draws before any library is added
    expect(compile(text).diagnostics).toEqual([]);
  });

  it("has unique ids", () => {
    expect(new Set(EXAMPLES.map((e) => e.id)).size).toBe(EXAMPLES.length);
  });

  it("keeps the ids that links use (the plugin README links to these)", () => {
    const ids = EXAMPLES.map((e) => e.id);
    expect(ids).toEqual(expect.arrayContaining(["first", "wireframe", "journey", "kingfisher", "panda"]));
  });

  it("finds an example from a `#example=` link", () => {
    expect(exampleFromHash("#example=panda")?.file).toBe("examples/12_teddy.zyxd");
    expect(exampleFromHash("example=first")?.id).toBe("first");
    expect(exampleFromHash("#example=nope")).toBeNull();
    expect(exampleFromHash("#z=abc")).toBeNull();
    expect(exampleFromHash("")).toBeNull();
  });
});

describe("share links", () => {
  it("keep the exact text, with any characters", async () => {
    const text = 'box is rect(x=10, y=10, width=80, height=40, label="Héllo ✓ \\"quoted\\"")\n# comment\n';
    const hash = await encodeShare(text);
    expect(hash).toMatch(/^z=[A-Za-z0-9_-]+$/); // safe in a URL as is
    expect(await decodeShare(`#${hash}`)).toBe(text);
  });

  it("are much shorter than the text for a real drawing", async () => {
    const text = readFileSync(new URL("examples/14_architecture.zyxd", root), "utf8");
    expect((await encodeShare(text)).length).toBeLessThan(text.length / 2);
  });

  it("give null for other or damaged values", async () => {
    expect(await decodeShare("")).toBeNull();
    expect(await decodeShare("#section")).toBeNull();
    expect(await decodeShare("#z=not-deflate")).toBeNull();
  });
});
