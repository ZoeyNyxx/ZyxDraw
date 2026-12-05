/**
 * The **Libraries** dialog of the web editor (ZoeyNyxx/zyxd#15): the libraries kept in this
 * browser, the library repo's libraries with **Add** or **Update**, and opening a `.zyxdl` file.
 * The repo is read only on a click: opening the dialog fetches nothing.
 */
import { addFromFile, addFromRepo, majorOf, readIndex, type AddResult, type Fetcher, type IndexEntry, type StoredLibrary } from "./libraries.js";
import type { LibraryStore } from "./library-store.js";

/** The library repo's page, for reading a library before adding it. */
const REPO_PAGE = "https://github.com/ZoeyNyxx/zyxd-library";

/** Reads a URL as text, with messages that say what went wrong. */
export const fetchText: Fetcher = async (url) => {
  let res: Response;
  try {
    res = await fetch(url, { cache: "no-cache" });
  } catch {
    throw new Error("the library repo can't be reached. Are you offline?");
  }
  if (!res.ok) throw new Error(res.status === 404 ? "not found in the library repo" : `the library repo answered ${res.status}`);
  return res.text();
};

export class LibraryDialog {
  private index: IndexEntry[] | null = null;
  private indexError: string | null = null;
  private loadingIndex: Promise<IndexEntry[]> | null = null;
  private busy = false;
  private readonly fileInput: HTMLInputElement;

  constructor(
    private readonly dialog: HTMLDialogElement,
    private readonly store: LibraryStore,
    /** After libraries were added or removed: draw again. */
    private readonly changed: () => void,
    private readonly toast: (text: string) => void,
  ) {
    this.fileInput = document.createElement("input");
    this.fileInput.type = "file";
    this.fileInput.accept = ".zyxdl";
    this.fileInput.multiple = true;
    this.fileInput.hidden = true;
    this.fileInput.addEventListener("change", () => void this.openFiles());
    dialog.addEventListener("click", (e) => {
      // A click on the backdrop closes it.
      if (e.target === dialog) dialog.close();
    });
  }

  open(): void {
    this.render();
    if (!this.dialog.open) this.dialog.showModal();
  }

  /** **Add** from a drawing's notice: one library and what it imports, newest version. */
  async add(name: string): Promise<void> {
    const index = await this.readIndex();
    if (!index) {
      this.toast(this.indexError ?? "Could not read the list of libraries.");
      return;
    }
    await this.run(() => addFromRepo(name, index, fetchText, this.store.all));
  }

  private readIndex(): Promise<IndexEntry[] | null> {
    if (this.index) return Promise.resolve(this.index);
    this.loadingIndex ??= readIndex(fetchText);
    return this.loadingIndex.then(
      (index) => {
        this.index = index;
        this.indexError = null;
        return index;
      },
      (err: unknown) => {
        this.loadingIndex = null;
        this.indexError = err instanceof Error ? err.message : String(err);
        return null;
      },
    );
  }

  /** Runs one add, keeps what it gives, and says what happened. */
  private async run(add: () => Promise<AddResult>): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    this.render();
    try {
      const result = await add();
      if (!result.ok) {
        this.toast(result.problem);
        return;
      }
      try {
        await this.store.put(result.libraries);
      } catch {
        this.toast("The browser didn't keep the library: it works until you close this page.");
      }
      const names = result.libraries.map((l) => `${l.name}${l.version ? ` ${l.version}` : ""}`);
      this.toast(`Added ${names.join(", ")}`);
      this.changed();
    } finally {
      this.busy = false;
      this.render();
    }
  }

  private async update(entry: IndexEntry, kept: StoredLibrary): Promise<void> {
    const from = majorOf(kept.version);
    const to = majorOf(entry.version);
    const yours = kept.from === "file" ? "\n\nYours was opened from a file: it is replaced by the repo's." : "";
    if (from !== null && to !== null && to > from) {
      if (!window.confirm(`${entry.name} ${entry.version} is a major update from ${kept.version ?? "yours"}: it may change drawings that use it.${yours}\n\nUpdate anyway?`)) return;
    } else if (yours && !window.confirm(`Replace your ${entry.name} with the repo's ${entry.version}?${yours}`)) {
      return;
    }
    await this.run(() => addFromRepo(entry.name, this.index ?? [entry], fetchText, this.store.all));
  }

  private async remove(lib: StoredLibrary): Promise<void> {
    if (!window.confirm(`Remove ${lib.name} from this browser? Drawings that import it can't use its shapes until you add it again.`)) return;
    try {
      await this.store.remove(lib.file);
    } catch {
      // Gone from this page anyway.
    }
    this.toast(`Removed ${lib.name}`);
    this.changed();
    this.render();
  }

  private async openFiles(): Promise<void> {
    const files = [...(this.fileInput.files ?? [])];
    this.fileInput.value = "";
    for (const file of files) {
      const text = await file.text();
      await this.run(() =>
        addFromFile(
          file.name,
          text,
          async () => {
            const index = await this.readIndex();
            if (!index) throw new Error(this.indexError ?? "could not read the list of libraries");
            return index;
          },
          fetchText,
          this.store.all,
        ),
      );
    }
  }

  private async showRepo(): Promise<void> {
    this.render(true);
    await this.readIndex();
    this.render();
  }

  // ---- drawing the dialog ------------------------------------------------------------------

  private render(loading = false): void {
    const d = this.dialog;
    d.replaceChildren();
    d.setAttribute("aria-labelledby", "libraries-title");

    const head = el("div", "libraries-head");
    const title = el("h2", "", "Libraries");
    title.id = "libraries-title";
    const close = el("button", "libraries-close", "Close");
    close.type = "button";
    close.addEventListener("click", () => d.close());
    head.append(title, close);

    const intro = el("p", "libraries-intro");
    intro.append(
      "A library adds ready-made shapes to import into drawings. Libraries are kept in this browser and work offline. Nothing is downloaded until you click ",
      el("strong", "", "Add"),
      ".",
    );
    if (!this.store.lasting) intro.append(" This browser doesn't keep them (a private window?): they last until you close the page.");

    d.append(head, intro, this.haveSection(), this.repoSection(loading), this.fileSection(), this.fileInput);
  }

  private haveSection(): HTMLElement {
    const section = el("section", "libraries-section");
    section.append(el("h3", "", "In this browser"));
    const libs = [...this.store.all.values()].sort((a, b) => a.name.localeCompare(b.name));
    if (libs.length === 0) {
      section.append(el("p", "libraries-empty", "None yet."));
      return section;
    }
    const list = el("ul", "libraries-list");
    for (const lib of libs) {
      const item = el("li");
      const info = el("div", "libraries-info");
      info.append(el("code", "", lib.name), el("span", "libraries-version", lib.version ?? ""), el("span", "libraries-source", lib.from === "file" ? "from a file" : ""));
      const remove = button("Remove", () => void this.remove(lib));
      remove.disabled = this.busy;
      item.append(info, remove);
      list.append(item);
    }
    section.append(list);
    return section;
  }

  private repoSection(loading: boolean): HTMLElement {
    const section = el("section", "libraries-section");
    const h = el("h3");
    const link = el("a", "", "the library repo");
    link.href = REPO_PAGE;
    link.target = "_blank";
    link.rel = "noopener";
    h.append("From ", link);
    section.append(h);

    if (!this.index) {
      if (loading) section.append(el("p", "libraries-empty", "Reading the list…"));
      else {
        if (this.indexError) section.append(el("p", "libraries-error", this.indexError));
        section.append(button(this.indexError ? "Try again" : "Show the libraries", () => void this.showRepo()));
      }
      return section;
    }

    const list = el("ul", "libraries-list");
    for (const entry of this.index) {
      const kept = this.store.all.get(entry.file);
      const item = el("li");
      const info = el("div", "libraries-info");
      const name = el("a", "", entry.name);
      name.href = `${REPO_PAGE}/blob/main/${entry.file}`;
      name.target = "_blank";
      name.rel = "noopener";
      info.append(name, el("span", "libraries-version", entry.version), el("p", "libraries-description", entry.description));
      if (entry.imports.length > 0) info.append(el("p", "libraries-imports", `Also adds: ${entry.imports.join(", ")}`));
      let action: HTMLButtonElement;
      if (!kept) action = button("Add", () => void this.run(() => addFromRepo(entry.name, this.index ?? [entry], fetchText, this.store.all)));
      else if (kept.from === "repo" && kept.version === entry.version) {
        action = button("Added", () => undefined);
        action.disabled = true;
      } else action = button(`Update to ${entry.version}`, () => void this.update(entry, kept));
      if (this.busy) action.disabled = true;
      item.append(info, action);
      list.append(item);
    }
    if (this.index.length === 0) section.append(el("p", "libraries-empty", "The repo has no libraries yet."));
    section.append(list);
    return section;
  }

  private fileSection(): HTMLElement {
    const section = el("section", "libraries-section");
    section.append(el("h3", "", "From your computer"));
    const open = button("Open a .zyxdl file", () => this.fileInput.click());
    open.disabled = this.busy;
    section.append(open);
    return section;
  }
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function button(text: string, onClick: () => void): HTMLButtonElement {
  const b = el("button", "", text);
  b.type = "button";
  b.addEventListener("click", onClick);
  return b;
}
