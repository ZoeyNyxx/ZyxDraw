/**
 * The demo's notices, right-click menus and icons for the drawing area (`EditorUi`). The plugin
 * passes Obsidian's own; these are small plain-DOM versions. Icons are Lucide, the icon set
 * Obsidian uses, so the toolbar looks the same. Only the icons the drawing area asks for are
 * bundled.
 */
import {
  Blend, ChevronDown, ChevronUp, ChevronsDown, ChevronsUp, Circle, CircleSlash, ClipboardPaste, Code, Copy, CopyPlus,
  CornerDownRight, Crosshair, Eraser, FileCode, Grid3x3, Group, Hand, Hash, ListOrdered, Maximize, MousePointer2,
  Palette, PenTool, Pentagon, Scissors, Slash, Spline, Square, Trash, Triangle, Type, Ungroup, ZoomIn, ZoomOut,
  ChevronRight, Component, Eye, EyeOff, Frame, Layers, Minus, Plus, Shapes, Trash2,
  createElement, type IconNode,
} from "lucide";
import type { EditorUi, MenuEntry } from "../../src/editor/index.js";

const ICONS: Record<string, IconNode> = {
  blend: Blend, "chevron-down": ChevronDown, "chevron-up": ChevronUp, "chevrons-down": ChevronsDown, "chevrons-up": ChevronsUp,
  circle: Circle, "circle-slash": CircleSlash, "clipboard-paste": ClipboardPaste, code: Code, copy: Copy, "copy-plus": CopyPlus,
  "corner-down-right": CornerDownRight, crosshair: Crosshair, eraser: Eraser, "file-code": FileCode, "grid-3x3": Grid3x3,
  group: Group, hand: Hand, hash: Hash, "list-ordered": ListOrdered, maximize: Maximize, "mouse-pointer-2": MousePointer2,
  palette: Palette, "pen-tool": PenTool, pentagon: Pentagon, scissors: Scissors, slash: Slash, spline: Spline, square: Square,
  trash: Trash, triangle: Triangle, type: Type, ungroup: Ungroup, "zoom-in": ZoomIn, "zoom-out": ZoomOut,
  "chevron-right": ChevronRight, component: Component, eye: Eye, "eye-off": EyeOff, frame: Frame, layers: Layers,
  minus: Minus, plus: Plus, shapes: Shapes, "trash-2": Trash2,
};

function putIcon(el: HTMLElement, name: string): void {
  const node = ICONS[name];
  if (!node) return;
  const svg = createElement(node, { width: 18, height: 18, "stroke-width": 2, class: "svg-icon" });
  el.replaceChildren(svg);
}

let openMenu: HTMLElement | null = null;

function closeMenu(): void {
  openMenu?.remove();
  openMenu = null;
}

function showMenu(entries: readonly MenuEntry[], at: MouseEvent): void {
  closeMenu();
  const doc = document;
  const menu = doc.createElement("div");
  menu.className = "demo-menu";
  menu.setAttribute("role", "menu");
  for (const entry of entries) {
    if (entry === "separator") {
      // No line at the start, at the end, or twice in a row (as Obsidian's menus do).
      const last = menu.lastElementChild;
      if (last && !last.classList.contains("demo-menu-separator")) menu.appendChild(Object.assign(doc.createElement("div"), { className: "demo-menu-separator" }));
      continue;
    }
    const item = doc.createElement("button");
    item.type = "button";
    item.className = "demo-menu-item";
    item.setAttribute("role", "menuitem");
    const icon = doc.createElement("span");
    icon.className = "demo-menu-icon";
    putIcon(icon, entry.icon);
    item.append(icon, entry.title);
    item.addEventListener("click", () => {
      closeMenu();
      entry.action();
    });
    menu.appendChild(item);
  }
  if (menu.lastElementChild?.classList.contains("demo-menu-separator")) menu.lastElementChild.remove();
  doc.body.appendChild(menu);
  // At the mouse, kept inside the window.
  const r = menu.getBoundingClientRect();
  menu.style.left = `${Math.max(4, Math.min(at.clientX, window.innerWidth - r.width - 4))}px`;
  menu.style.top = `${Math.max(4, Math.min(at.clientY, window.innerHeight - r.height - 4))}px`;
  openMenu = menu;
  menu.querySelector<HTMLButtonElement>(".demo-menu-item")?.focus();
  menu.addEventListener("keydown", (e) => {
    const items = [...menu.querySelectorAll<HTMLButtonElement>(".demo-menu-item")];
    const i = items.indexOf(doc.activeElement as HTMLButtonElement);
    if (e.key === "ArrowDown") items[(i + 1) % items.length]?.focus();
    else if (e.key === "ArrowUp") items[(i - 1 + items.length) % items.length]?.focus();
    else return;
    e.preventDefault();
  });
}

// A menu closes on a click elsewhere, Escape, scrolling or resizing.
document.addEventListener("pointerdown", (e) => {
  if (openMenu && !openMenu.contains(e.target as Node)) closeMenu();
}, true);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeMenu();
});
window.addEventListener("resize", closeMenu);
document.addEventListener("scroll", closeMenu, true);

/** `toast`: shows a short message (the page's own). */
export function browserUi(toast: (text: string) => void): EditorUi {
  return {
    notice: (text) => toast(text.replace(/^ZyxDraw: /, "")),
    menu: showMenu,
    icon: putIcon,
    isMac: /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent),
  };
}
