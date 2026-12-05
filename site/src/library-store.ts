/**
 * The web editor's library folder (ZoeyNyxx/zyxd#15): the libraries added in this browser, kept in
 * IndexedDB so they work offline. Where IndexedDB can't be opened (some private windows), they are
 * kept only until the page is closed, and `lasting` is false.
 */
import type { StoredLibrary } from "./libraries.js";

const DB = "zyxd-editor";
const STORE = "libraries";

export class LibraryStore {
  /** Every library, by its file in the library folder (`shapes/speech.zyxdl`). */
  readonly all = new Map<string, StoredLibrary>();

  private constructor(
    private readonly db: IDBDatabase | null,
    /** True when the libraries outlast the page. */
    readonly lasting: boolean,
  ) {}

  static async open(): Promise<LibraryStore> {
    let db: IDBDatabase | null = null;
    try {
      db = await openDb();
    } catch {
      db = null;
    }
    const store = new LibraryStore(db, db !== null);
    if (db) {
      try {
        const all = (await request(db.transaction(STORE).objectStore(STORE).getAll())) as StoredLibrary[];
        for (const lib of all) store.all.set(lib.file, lib);
      } catch {
        // Unreadable: start empty, as a new browser would.
      }
    }
    return store;
  }

  /** Keeps these libraries, replacing any with the same file. */
  async put(libraries: StoredLibrary[]): Promise<void> {
    for (const lib of libraries) this.all.set(lib.file, lib);
    if (!this.db) return;
    const tx = this.db.transaction(STORE, "readwrite");
    for (const lib of libraries) tx.objectStore(STORE).put(lib);
    await done(tx);
  }

  async remove(file: string): Promise<void> {
    this.all.delete(file);
    if (!this.db) return;
    const tx = this.db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(file);
    await done(tx);
  }
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("no IndexedDB"));
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "file" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB failed"));
    req.onblocked = () => reject(new Error("IndexedDB blocked"));
  });
}

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB failed"));
  });
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("IndexedDB failed"));
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB aborted"));
  });
}
