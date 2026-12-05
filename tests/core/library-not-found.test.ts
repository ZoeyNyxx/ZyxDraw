// "Library not found": where a file downloaded by hand should go, and a link to help (ZoeyNyxx/zyxd#14).
import { describe, expect, it } from "vitest";
import { LIBRARY_HELP, compile, compileWithImports, loadLibraries, misplacedCandidates, problemsOf } from "../api.js";

const SPEECH = "---\nname: shapes.speech\nversion: 1.0.0\n---\nsay is shape(label):\n  t is text(label)\n";
const DRAWING = 'import say from shapes.speech\ns is say(label="Hi")\n';

describe("library not found", () => {
  it("still lists where it looked, and links to the help page", () => {
    const r = compile(DRAWING, { path: "notes/d.zyxd", libraryFolder: "Libs" });
    expect(r.diagnostics[0].message).toBe(
      "Zyxd library `shapes.speech` not found. Looked for `notes/shapes/speech.zyxdl` and `Libs/shapes/speech.zyxdl`. Folder and file names of libraries cannot contain dots",
    );
    expect(r.diagnostics[0].help).toEqual(LIBRARY_HELP);
    expect(LIBRARY_HELP.url).toBe("https://github.com/ZoeyNyxx/zyxd-library#readme");
  });

  it("says where to move a library dropped without its folders, in the library folder", () => {
    const r = compile(DRAWING, { path: "notes/d.zyxd", libraryFolder: "Libs", libraries: new Map([["Libs/speech.zyxdl", SPEECH]]) });
    expect(r.diagnostics[0].message).toBe(
      "Zyxd library `shapes.speech` not found. Looked for `notes/shapes/speech.zyxdl` and `Libs/shapes/speech.zyxdl`. `Libs/speech.zyxdl` says it is `shapes.speech`: move it to `Libs/shapes/`",
    );
  });

  it("and next to the drawing, for a name with several folders", () => {
    const lib = SPEECH.replace("shapes.speech", "comic.shapes.speech");
    const r = compile("import say from comic.shapes.speech\n", { path: "d.zyxd", libraries: new Map([["speech.zyxdl", lib]]) });
    expect(r.diagnostics[0].message).toMatch(/`speech.zyxdl` says it is `comic.shapes.speech`: move it to `comic\/shapes\/`$/);
  });

  it("says nothing more when the file there is another library, or has no frontmatter", () => {
    for (const text of [SPEECH.replace("shapes.speech", "other.speech"), "say is shape(label):\n  t is text(label)\n"]) {
      const r = compile(DRAWING, { path: "d.zyxd", libraryFolder: "Libs", libraries: new Map([["Libs/speech.zyxdl", text]]) });
      expect(r.diagnostics[0].message).toMatch(/cannot contain dots$/);
    }
  });

  it("a library that imports a missing library passes the link on to the drawing", () => {
    const icons = "import say from shapes.speech\nicon is shape():\n  r is rect()\n";
    const r = compile("import icon from icons\n", { path: "d.zyxd", libraries: new Map([["icons.zyxdl", icons]]) });
    expect(r.diagnostics[0].message).toMatch(/^In `icons.zyxdl`: Zyxd library `shapes.speech` not found/);
    expect(r.diagnostics[0].help).toEqual(LIBRARY_HELP);
  });

  it("other problems have no link", () => {
    expect(compile("a is rect(stroek=red)\n").diagnostics[0].help).toBeUndefined();
  });

  it("the JSON of `check` and `inspect` has the link", () => {
    const r = compile(DRAWING, { path: "d.zyxd" });
    expect(problemsOf(DRAWING, r.diagnostics)[0].help).toEqual({ text: "How to get libraries", url: LIBRARY_HELP.url });
  });
});

describe("where a misplaced library is looked for", () => {
  it("only the last part of the name, at the top of the folders an import looks in", () => {
    expect(misplacedCandidates("notes/d.zyxd", "shapes.speech", "Libs")).toEqual(["notes/speech.zyxdl", "Libs/speech.zyxdl"]);
    expect(misplacedCandidates("d.zyxd", "a.b.c")).toEqual(["c.zyxdl"]);
    expect(misplacedCandidates("Libs/x.zyxdl", "shapes.speech", "Libs")).toEqual(["Libs/speech.zyxdl"]);
  });

  it("nothing for a name without folders, or a bad name", () => {
    expect(misplacedCandidates("d.zyxd", "speech", "Libs")).toEqual([]);
    expect(misplacedCandidates("d.zyxd", "shapes/speech")).toEqual([]);
  });

  it("the loader reads those places only when the library is not found", async () => {
    const asked: string[] = [];
    const files = new Map([["Libs/speech.zyxdl", SPEECH]]);
    const read = async (p: string) => (asked.push(p), files.get(p) ?? null);
    await loadLibraries(DRAWING, "notes/d.zyxd", read, "Libs");
    expect(asked).toEqual([
      "notes/shapes/speech.zyxdl",
      "Libs/shapes/speech.zyxdl",
      "notes/shapes/speech.zyxd",
      "Libs/shapes/speech.zyxd",
      "notes/speech.zyxdl",
      "Libs/speech.zyxdl",
    ]);

    asked.length = 0;
    files.set("Libs/shapes/speech.zyxdl", SPEECH);
    await loadLibraries(DRAWING, "notes/d.zyxd", read, "Libs");
    expect(asked).toEqual(["notes/shapes/speech.zyxdl", "Libs/shapes/speech.zyxdl"]);
  });

  it("end to end: with the file read through the host", async () => {
    const files = new Map([["Libs/speech.zyxdl", SPEECH]]);
    const r = await compileWithImports(DRAWING, async (p) => files.get(p) ?? null, { path: "notes/d.zyxd", libraryFolder: "Libs" });
    expect(r.diagnostics[0].message).toMatch(/`Libs\/speech.zyxdl` says it is `shapes.speech`: move it to `Libs\/shapes\/`$/);
  });
});
