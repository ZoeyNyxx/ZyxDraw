/** A small helper for building the editor's elements in plain DOM. */

export interface ElInfo {
  /** Class names, space-separated. */
  cls?: string;
  text?: string;
  /** For `input` and `button`. */
  type?: string;
  /** For `option` and `input`. */
  value?: string;
  /** For `a`. */
  href?: string;
  /** Attributes; `null` or `false` leaves one out, `true` sets it empty. */
  attr?: Record<string, string | number | boolean | null>;
}

/** Makes an element in `parent`'s document and appends it to `parent`. */
export function el<K extends keyof HTMLElementTagNameMap>(parent: HTMLElement, tag: K, info: ElInfo = {}): HTMLElementTagNameMap[K] {
  const e = parent.ownerDocument.createElement(tag);
  if (info.cls) e.className = info.cls;
  if (info.text !== undefined) e.textContent = info.text;
  if (info.type) e.setAttribute("type", info.type);
  if (info.value !== undefined) e.setAttribute("value", info.value);
  if (info.href !== undefined) e.setAttribute("href", info.href);
  for (const [name, value] of Object.entries(info.attr ?? {})) {
    if (value === null || value === false) continue;
    e.setAttribute(name, value === true ? "" : String(value));
  }
  parent.appendChild(e);
  return e;
}
