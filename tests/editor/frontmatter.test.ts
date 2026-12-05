// Frontmatter in the text editor (ZoeyNyxx/zyxd#12): colors and suggestions.
import { CompletionContext } from "@codemirror/autocomplete";
import { EditorState } from "@codemirror/state";
import { describe, expect, it } from "vitest";
import { scanHighlights } from "../../src/editor/highlight.js";
import { complete } from "../../src/editor/language.js";

function colored(doc: string): [string, string][] {
  return scanHighlights(doc).map((t) => [doc.slice(t.from, t.to), t.cls]);
}

/** Suggestions where `|` is in `doc`, as when typing there. */
function suggest(doc: string, library = false): string[] {
  const at = doc.indexOf("|");
  const text = doc.replace("|", "");
  const result = complete(new CompletionContext(EditorState.create({ doc: text }), at, true), library);
  return (result?.options ?? []).map((o) => o.label);
}

describe("frontmatter in the editor", () => {
  it("colors the fences and comments, keys and values, then the Zyxd as usual", () => {
    const doc = '---\n# about\ntitle: "Plan #1" # note\ntags:\n  - a\n---\nbox is rect(x=1)\n';
    expect(colored(doc)).toEqual([
      ["---", "comment"],
      ["# about", "comment"],
      ["title", "property"],
      [":", "operator"],
      ['"Plan #1"', "string"],
      ["# note", "comment"],
      ["tags", "property"],
      [":", "operator"],
      ["-", "operator"],
      ["a", "string"],
      ["---", "comment"],
      ["box", "def"],
      ["is", "keyword"],
      ["rect", "keyword"],
      ["x", "property"],
      ["=", "operator"],
      ["1", "number"],
    ]);
  });

  it("ranges stay sorted and apart, as CodeMirror needs", () => {
    const doc = "---\nname: x # c\ntags: [a, b]\n---\nrect()\n";
    const ranges = scanHighlights(doc);
    for (let i = 1; i < ranges.length; i++) expect(ranges[i].from).toBeGreaterThanOrEqual(ranges[i - 1].to);
  });

  it("suggests the known keys not yet used, at the start of a line", () => {
    expect(suggest("---\nname: x\n|\n---\nrect()\n")).toEqual(["version", "description", "author", "license", "tags", "zyxd", "title"]);
    expect(suggest("---\nver|\n---\n")).toContain("version");
  });

  it("leaves out `title` in a library, and suggests nothing after a key", () => {
    expect(suggest("---\n|\n---\n", true)).not.toContain("title");
    expect(suggest("---\nname: sha|\n---\n")).toEqual([]);
  });

  it("after the frontmatter, suggests Zyxd as usual", () => {
    expect(suggest("---\nname: x\n---\nrec|")).toContain("rect");
  });
});
