/**
 * What the editor asks its host for, where each host looks different: notices, right-click
 * menus, icons, and whether keys are shown as `Cmd` (Mac) or `Ctrl`. The Obsidian plugin passes
 * Obsidian's own; a web page passes simple browser ones.
 */

/** One item of a right-click menu. Icon names are Lucide icon names (`trash`, `copy`, ...). */
export interface MenuItem {
  title: string;
  icon: string;
  action: () => void;
}

/** A menu item, or a line between groups of items. */
export type MenuEntry = MenuItem | "separator";

export interface EditorUi {
  /** A short message that goes away by itself. */
  notice(text: string): void;
  /** A right-click menu at the mouse. */
  menu(entries: readonly MenuEntry[], at: MouseEvent): void;
  /** Puts the named icon into `el` (a Lucide icon name). `el` stays empty when the name is unknown. */
  icon(el: HTMLElement, name: string): void;
  /** Mac keyboard: `Cmd` instead of `Ctrl` in hints and menus. */
  readonly isMac: boolean;
}

/** The two guides of the drawing area, switched on and off by the host. */
export type Guide = "grid" | "coordinates";
