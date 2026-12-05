// Doc comments in the text editor (ZoeyNyxx/zyxd#13): a tag is colored as a keyword.
import { describe, expect, it } from "vitest";
import { scanHighlights } from "../../src/editor/highlight.js";

function colored(doc: string): [string, string][] {
  return scanHighlights(doc).map((t) => [doc.slice(t.from, t.to), t.cls]);
}

describe("doc comments in the editor", () => {
  it("colors the tag of a `##` line as a keyword, the rest as a comment", () => {
    expect(colored("## @hint Aim the tail.\n## A bubble.\n# @hint plain comment\n")).toEqual([
      ["## ", "comment"],
      ["@hint", "keyword"],
      [" Aim the tail.", "comment"],
      ["## A bubble.", "comment"],
      ["# @hint plain comment", "comment"],
    ]);
  });

  it("a `#` after code stays a comment", () => {
    expect(colored("box is rect() ## @hint no\n").slice(-1)).toEqual([["## @hint no", "comment"]]);
  });
});
