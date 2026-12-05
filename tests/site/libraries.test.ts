// Libraries in the web editor (ZoeyNyxx/zyxd#15): adding from the library repo or a file, with the
// libraries they import, the size limit and the compile check. The repo is a fake `Fetcher`.
import { describe, expect, it } from "vitest";
import { compile } from "../../src/index.js";
import {
  DRAWING_PATH, FOLDER, MAX_BYTES, REPO, addFromFile, addFromRepo, importsOf, libraryFiles, majorOf, missingImports, readIndex,
  type IndexEntry, type StoredLibrary,
} from "../../site/src/libraries.js";

const lib = (name: string, body: string, version = "1.0.0") => `---\nname: ${name}\nversion: ${version}\n---\n${body}`;
const BASE = lib("shapes.base", "export box\nbox is shape(label=\"\"):\n  r is rect(width=40, height=20)\n");
const SPEECH = lib("shapes.speech", "import box from shapes.base\nexport say\nsay is shape(label):\n  b is box()\n  t is text(label)\n");

function entry(name: string, imports: string[] = [], version = "1.0.0"): IndexEntry {
  return { name, version, description: "", license: "MIT", zyxd: "0.6", file: `${name.replace(/\./g, "/")}.zyxdl`, imports };
}
const INDEX = [entry("shapes.base"), entry("shapes.speech", ["shapes.base"])];

/** A fake repo: its files by URL, and the URLs asked for. */
function repo(files: Record<string, string>) {
  const asked: string[] = [];
  const fetchText = (url: string) => {
    asked.push(url.slice(REPO.length));
    const text = files[url.slice(REPO.length)];
    return text === undefined ? Promise.reject(new Error("not found in the library repo")) : Promise.resolve(text);
  };
  return { fetchText, asked };
}
const FILES = { "shapes/base.zyxdl": BASE, "shapes/speech.zyxdl": SPEECH };
const none = new Map<string, StoredLibrary>();
const keep = (libs: StoredLibrary[]) => new Map(libs.map((l) => [l.file, l]));

describe("readIndex", () => {
  it("reads format 1", async () => {
    const { fetchText } = repo({ "index.json": JSON.stringify({ format: 1, libraries: INDEX }) });
    expect(await readIndex(fetchText)).toEqual(INDEX);
  });

  it("says when the list can't be read or has another format", async () => {
    await expect(readIndex(repo({}).fetchText)).rejects.toThrow("Could not read the list of libraries: not found in the library repo");
    await expect(readIndex(repo({ "index.json": '{"format":2,"libraries":[]}' }).fetchText)).rejects.toThrow(/format/);
  });
});

describe("addFromRepo", () => {
  it("adds a library with the ones it imports", async () => {
    const { fetchText, asked } = repo(FILES);
    const r = await addFromRepo("shapes.speech", INDEX, fetchText, none);
    expect(r.ok && r.libraries.map((l) => [l.name, l.file, l.version, l.from])).toEqual([
      ["shapes.speech", "shapes/speech.zyxdl", "1.0.0", "repo"],
      ["shapes.base", "shapes/base.zyxdl", "1.0.0", "repo"],
    ]);
    expect(asked).toEqual(["shapes/speech.zyxdl", "shapes/base.zyxdl"]);
  });

  it("keeps an imported library already in the browser, but updates the one asked for", async () => {
    const old = { name: "shapes.base", file: "shapes/base.zyxdl", text: BASE, version: "0.9.0", from: "repo" as const };
    const { fetchText, asked } = repo(FILES);
    const r = await addFromRepo("shapes.speech", INDEX, fetchText, keep([old]));
    expect(r.ok && r.libraries.map((l) => l.name)).toEqual(["shapes.speech"]);
    expect(asked).toEqual(["shapes/speech.zyxdl"]);
    const again = await addFromRepo("shapes.base", INDEX, repo(FILES).fetchText, keep([old]));
    expect(again.ok && again.libraries[0].version).toBe("1.0.0");
  });

  it("adds nothing when a library is not in the repo", async () => {
    expect(await addFromRepo("shapes.nope", INDEX, repo(FILES).fetchText, none)).toEqual({ ok: false, problem: "`shapes.nope` is not in the library repo." });
    const r = await addFromRepo("shapes.speech", [entry("shapes.speech", ["shapes.base"])], repo(FILES).fetchText, none);
    expect(r).toEqual({ ok: false, problem: "`shapes.speech` imports `shapes.base`, which is not in the library repo." });
  });

  it("adds nothing when a file can't be read", async () => {
    const r = await addFromRepo("shapes.speech", INDEX, repo({ "shapes/speech.zyxdl": SPEECH }).fetchText, none);
    expect(r).toEqual({ ok: false, problem: "Could not read `shapes.base`: not found in the library repo" });
  });

  it("refuses a file over the size limit", async () => {
    const big = lib("shapes.base", `${"# padding\n".repeat(MAX_BYTES / 10)}box is shape():\n  r is rect()\n`);
    const r = await addFromRepo("shapes.base", INDEX, repo({ "shapes/base.zyxdl": big }).fetchText, none);
    expect(!r.ok && r.problem).toMatch(/^`shapes.base` is \d+ kB; a library may be up to 200 kB\.$/);
  });

  it("refuses a file with errors", async () => {
    const broken = lib("shapes.base", "box is shape(:\n");
    const r = await addFromRepo("shapes.base", INDEX, repo({ "shapes/base.zyxdl": broken }).fetchText, none);
    expect(!r.ok && r.problem).toMatch(/^`shapes.base` has errors, so it was not added\. Line 5: /);
  });

  it("refuses a file that says it is another library", async () => {
    const r = await addFromRepo("shapes.base", INDEX, repo({ "shapes/base.zyxdl": SPEECH }).fetchText, none);
    expect(r).toEqual({ ok: false, problem: "The file for `shapes.base` says it is `shapes.speech`." });
  });

  it("stops on a cycle of imports", async () => {
    const a = lib("loop.a", "import b from loop.b\nexport a\na is shape():\n  r is rect()\n");
    const b = lib("loop.b", "import a from loop.a\nexport b\nb is shape():\n  r is rect()\n");
    const { fetchText, asked } = repo({ "loop/a.zyxdl": a, "loop/b.zyxdl": b });
    await addFromRepo("loop.a", [entry("loop.a", ["loop.b"]), entry("loop.b", ["loop.a"])], fetchText, none);
    expect(asked).toEqual(["loop/a.zyxdl", "loop/b.zyxdl"]);
  });
});

describe("addFromFile", () => {
  const noIndex = () => Promise.reject(new Error("should not be read"));

  it("names it by its frontmatter, else by its file name", async () => {
    const r = await addFromFile("anything.zyxdl", BASE, noIndex, repo({}).fetchText, none);
    expect(r.ok && [r.libraries[0].name, r.libraries[0].file, r.libraries[0].from]).toEqual(["shapes.base", "shapes/base.zyxdl", "file"]);
    const plain = await addFromFile("icons.zyxdl", "icon is shape():\n  r is rect()\n", noIndex, repo({}).fetchText, none);
    expect(plain.ok && [plain.libraries[0].name, plain.libraries[0].version]).toEqual(["icons", null]);
  });

  it("refuses a file that isn't a library", async () => {
    expect(await addFromFile("drawing.zyxd", "rect()\n", noIndex, repo({}).fetchText, none)).toEqual({
      ok: false,
      problem: "`drawing.zyxd` is not a library: a library file ends in `.zyxdl`.",
    });
  });

  it("adds the libraries it imports from the repo, reading the list only then", async () => {
    let read = 0;
    const index = () => {
      read++;
      return Promise.resolve(INDEX);
    };
    const r = await addFromFile("speech.zyxdl", SPEECH, index, repo(FILES).fetchText, none);
    expect(r.ok && r.libraries.map((l) => [l.name, l.from])).toEqual([["shapes.speech", "file"], ["shapes.base", "repo"]]);
    expect(read).toBe(1);
    const have = keep([{ name: "shapes.base", file: "shapes/base.zyxdl", text: BASE, version: "1.0.0", from: "repo" }]);
    const again = await addFromFile("speech.zyxdl", SPEECH, noIndex, repo({}).fetchText, have);
    expect(again.ok && again.libraries.map((l) => l.name)).toEqual(["shapes.speech"]);
  });

  it("says when an import can't be had", async () => {
    const r = await addFromFile("speech.zyxdl", SPEECH, () => Promise.reject(new Error("offline")), repo({}).fetchText, none);
    expect(r).toEqual({ ok: false, problem: "`shapes.speech` imports `shapes.base`: offline" });
  });
});

describe("in a drawing", () => {
  it("imports from the library folder, and lists what is missing", async () => {
    const r = await addFromRepo("shapes.speech", INDEX, repo(FILES).fetchText, none);
    const have = keep(r.ok ? r.libraries : []);
    const drawing = 'import say from shapes.speech\nimport x from cloud.aws\nhi is say(label="Hi")\n';
    expect(missingImports(drawing, have)).toEqual(["cloud.aws"]);
    expect(importsOf(drawing)).toEqual(["shapes.speech", "cloud.aws"]);
    const ok = compile('import say from shapes.speech\nhi is say(label="Hi")\n', { path: DRAWING_PATH, libraryFolder: FOLDER, libraries: libraryFiles(have.values()) });
    expect(ok.diagnostics).toEqual([]);
    const missing = compile("import x from cloud.aws\n", { path: DRAWING_PATH, libraryFolder: FOLDER, libraries: libraryFiles(have.values()) });
    expect(missing.diagnostics[0].message).toMatch(/^Zyxd library `cloud.aws` not found. Looked for `library\/cloud\/aws.zyxdl`/);
  });

  it("reads the major version", () => {
    expect([majorOf("2.1.0"), majorOf("0.3.1"), majorOf(null), majorOf("x")]).toEqual([2, 0, null, null]);
  });
});
