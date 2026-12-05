/**
 * Attributes, shown in the bottom panel (under the drawing area): a form with every attribute of
 * the selected shape, or of the canvas when nothing is selected. Like the drawing, it never changes anything itself: each
 * committed field becomes a text edit (core/edit/properties), then everything is recompiled.
 */
import type { PanelView } from "./panels.js";
import { type CompileResult } from "../index.js";
import { colorToHex, hasSyntaxErrors } from "./colors.js";
import {
  SECTION_ORDER,
  allShapes,
  editableShape,
  propertySheet,
  setPathNumber,
  setProperty,
  stepsOf,
  type EditResult,
  type PropertyField,
  type PropertySection,
  type PropertySheet,
} from "../edit.js";
import { el } from "./el.js";
import type { EditorUi } from "./ui.js";

export interface AttributesHost {
  current(): { source: string; result: CompileResult } | null;
  apply(edit: EditResult, source: string): void;
  revealInSource(path: string): void;
  /** Selects a shape in the drawing (null = canvas). */
  select(path: string | null): void;
  /** Highlights step `step` of a path in the drawing (issue #40); nulls clear it. */
  highlightStep(path: string | null, step: number | null): void;
}

const COLOR_KINDS = new Set(["paint"]);

export class AttributesForm implements PanelView {
  readonly el: HTMLElement;
  private path: string | null = null;
  /** Sections the user closed, kept while switching shapes. */
  private readonly closed = new Set<PropertySection>();
  /** Whether the bottom panel is showing the form; while hidden, it is not rebuilt. */
  private shown = false;
  /** The steps of a path's `d` were closed by the user (issue #40). */
  private stepsClosed = false;

  constructor(
    parent: HTMLElement,
    private readonly host: AttributesHost,
    private readonly ui: EditorUi,
  ) {
    this.el = el(parent, "div", { cls: "zyxdraw-attributes" });
  }

  setShown(shown: boolean): void {
    this.shown = shown;
    if (shown) this.render();
  }

  /** Shows a shape (or the canvas for null). */
  show(path: string | null): void {
    this.path = path;
    this.render();
  }

  /** Re-reads the values after the text changed. */
  refresh(): void {
    this.render();
  }

  private render(): void {
    if (!this.shown) return;
    const cur = this.host.current();
    if (!cur) return; // a newer compile is on its way; it will call refresh()
    const target = { source: cur.source, scene: cur.result.scene, tree: cur.result.tree, diagnostics: cur.result.diagnostics };
    const sheet = propertySheet(target, this.path) ?? propertySheet(target, null)!;

    // Keep focus, and anything typed but not committed yet, across the rebuild.
    const active = this.el.ownerDocument.activeElement as HTMLInputElement | HTMLSelectElement | null;
    const focusName = active && this.el.contains(active) ? active.dataset.field : undefined;
    const typed = focusName && active instanceof HTMLInputElement && active.dataset.committed !== active.value ? active.value : undefined;
    const caret = active instanceof HTMLInputElement ? active.selectionStart : null;
    const scroll = this.el.scrollTop;

    this.el.replaceChildren();
    this.renderHeader(sheet);
    const lists = this.datalists(cur.result);
    const bySection = new Map<PropertySection, PropertyField[]>();
    for (const f of sheet.fields) {
      if (!bySection.has(f.section)) bySection.set(f.section, []);
      bySection.get(f.section)!.push(f);
    }
    for (const section of SECTION_ORDER) {
      const fields = bySection.get(section);
      if (!fields) continue;
      const details = el(this.el, "details", { cls: "zyxdraw-prop-section" });
      details.open = !this.closed.has(section);
      const summary = el(details, "summary", { text: section });
      const set = fields.filter((f) => f.value !== "").length;
      if (set > 0) el(summary, "span", { cls: "zyxdraw-prop-count", text: String(set) });
      details.addEventListener("toggle", () => (details.open ? this.closed.delete(section) : this.closed.add(section)));
      const grid = el(details, "div", { cls: "zyxdraw-prop-grid" });
      for (const f of fields) this.renderField(grid, sheet, f, lists);
    }
    this.renderSteps(cur.result, sheet);

    this.el.scrollTop = scroll;
    if (focusName) {
      const el = this.el.querySelector<HTMLInputElement | HTMLSelectElement>(`[data-field="${CSS.escape(focusName)}"]`);
      if (el) {
        if (typed !== undefined && el instanceof HTMLInputElement) el.value = typed;
        el.focus();
        if (el instanceof HTMLInputElement && caret !== null) el.setSelectionRange(caret, caret);
      }
    }
  }

  private renderHeader(sheet: PropertySheet): void {
    const head = el(this.el, "div", { cls: "zyxdraw-prop-header" });
    const title = el(head, "div", { cls: "zyxdraw-prop-title" });
    if (sheet.path === null) {
      el(title, "span", { cls: "zyxdraw-prop-type", text: "Canvas" });
    } else {
      el(title, "span", { cls: "zyxdraw-prop-type", text: sheet.type });
      el(title, "span", { cls: "zyxdraw-prop-name", text: sheet.name ?? "(no name)" });
    }
    const b = sheet.box;
    if (b) {
      const round = (n: number) => Math.round(n * 10) / 10;
      const text = sheet.path === null ? `${round(b.w)} × ${round(b.h)}` : `x ${round(b.x)}, y ${round(b.y)}, ${round(b.w)} × ${round(b.h)}`;
      el(head, "div", { cls: "zyxdraw-prop-box", text, attr: { "aria-label": "Position and size on the canvas, in pixels" } });
    }
    el(head, "div", { cls: "zyxdraw-toolbar-gap" });
    if (sheet.path !== null) {
      const path = sheet.path;
      this.iconButton(head, "file-code", "Show in text", () => this.host.revealInSource(path));
      this.iconButton(head, "frame", "Canvas attributes", () => this.host.select(null));
    }
    if (sheet.readOnly) el(this.el, "div", { cls: "zyxdraw-prop-readonly", text: sheet.readOnly });
  }

  private iconButton(parent: HTMLElement, icon: string, label: string, onClick: () => void): void {
    const b = el(parent, "button", { cls: "clickable-icon", attr: { "aria-label": label } });
    this.ui.icon(b, icon);
    b.addEventListener("click", onClick);
  }

  private renderField(grid: HTMLElement, sheet: PropertySheet, f: PropertyField, lists: Record<string, string>): void {
    const row = el(grid, "div", { cls: "zyxdraw-prop-row" });
    if (f.problem) row.classList.add("is-invalid");
    if (f.value !== "") row.classList.add("is-set");
    const id = `zyxdraw-prop-${Math.random().toString(36).slice(2)}`;
    const label = el(row, "label", { cls: "zyxdraw-prop-label", text: f.name, attr: { for: id } });
    if (f.required) el(label, "span", { cls: "zyxdraw-prop-required", text: "*" });
    const about = [f.help, f.written ? `Written as \`${f.written}\`` : undefined].filter((t) => t !== undefined);
    if (about.length > 0) label.setAttribute("aria-label", about.join("\n"));
    const control = el(row, "div", { cls: "zyxdraw-prop-control" });
    const commit = (value: string) => this.commit(sheet.path, f.name, value);

    if (f.kind === "enum" && f.options) {
      const select = el(control, "select", { cls: "dropdown", attr: { id, "data-field": f.name } });
      el(select, "option", { value: "", text: f.placeholder ? `${f.placeholder} (default)` : "(default)" });
      for (const o of f.options) el(select, "option", { value: o, text: o });
      if (f.value && !f.options.includes(f.value)) el(select, "option", { value: f.value, text: f.value });
      select.value = f.value;
      select.addEventListener("change", () => commit(select.value));
    } else {
      const input = el(control, "input", {
        type: "text",
        attr: { id, "data-field": f.name, spellcheck: "false", placeholder: f.placeholder ?? "" },
      });
      input.value = f.value;
      input.dataset.committed = f.value;
      const list = listFor(f);
      if (list && lists[list]) input.setAttribute("list", lists[list]);
      // Once per value: Enter commits, and the blur that may follow must not commit again.
      const commitInput = () => {
        if (!input.isConnected || input.value === input.dataset.committed) return;
        input.dataset.committed = input.value;
        commit(input.value);
      };
      input.addEventListener("change", commitInput);
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          commitInput();
        } else if (e.key === "Escape") {
          e.preventDefault();
          input.value = f.value;
          input.blur();
        }
      });
      if (COLOR_KINDS.has(f.kind)) this.colorSwatch(control, f, (hex) => commit(hex));
    }
    if (f.problem) {
      row.setAttribute("aria-label", f.problem);
      el(row, "div", { cls: "zyxdraw-prop-problem", text: f.problem });
    }
  }

  /**
   * A path's `d` as numbered steps in plain words (issue #40). Each number has its own field:
   * changing it changes only that number in the text. Hovering a step highlights it in the drawing.
   */
  private renderSteps(result: CompileResult, sheet: PropertySheet): void {
    if (sheet.path === null || sheet.type !== "path") return;
    const path = sheet.path;
    const shape = editableShape(result.scene, path);
    const found = shape && shape.path === path ? stepsOf(result.scene, shape) : null;
    if (!found) return;
    const details = el(this.el, "details", { cls: "zyxdraw-prop-section zyxdraw-steps-section" });
    details.open = !this.stepsClosed;
    const summary = el(details, "summary", { text: shape?.steps ? "Steps" : "Steps of d" });
    el(summary, "span", { cls: "zyxdraw-prop-count", text: String(found.steps.length) });
    details.addEventListener("toggle", () => (this.stepsClosed = !details.open));
    const list = el(details, "ol", { cls: "zyxdraw-steps" });
    let index = 0;
    found.steps.forEach((step, i) => {
      const li = el(list, "li");
      el(li, "div", { cls: "zyxdraw-step-words", text: step.words });
      const numbers = el(li, "div", { cls: "zyxdraw-step-numbers" });
      for (const n of step.numbers) {
        const at = index++;
        const field = el(numbers, "label", { cls: "zyxdraw-step-number" });
        el(field, "span", { text: n.label });
        const input = el(field, "input", { type: "text", attr: { "data-field": `d#${at}`, spellcheck: "false", inputmode: "decimal" } });
        input.value = String(n.value);
        input.dataset.committed = input.value;
        if (sheet.readOnly) input.disabled = true;
        const commit = () => {
          if (!input.isConnected || input.value === input.dataset.committed) return;
          input.dataset.committed = input.value;
          this.commitNumber(path, at, input.value);
        };
        input.addEventListener("change", commit);
        input.addEventListener("keydown", (e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit();
          } else if (e.key === "Escape") {
            e.preventDefault();
            input.value = String(n.value);
            input.blur();
          }
        });
      }
      li.addEventListener("mouseenter", () => this.host.highlightStep(path, i));
      li.addEventListener("mouseleave", () => this.host.highlightStep(null, null));
    });
  }

  /** Changes one number of a path's `d`, as a text edit of only that number. */
  private commitNumber(path: string, index: number, value: string): void {
    const cur = this.host.current();
    if (!cur) return;
    if (hasSyntaxErrors(cur.result)) {
      this.ui.notice("ZyxDraw: fix the syntax errors in the text first");
      this.render();
      return;
    }
    const edit = setPathNumber({ source: cur.source, scene: cur.result.scene }, path, index, value);
    if (edit.edits.length === 0) {
      for (const n of edit.notices) this.ui.notice(`ZyxDraw: ${n}`);
      this.render();
      return;
    }
    this.host.apply(edit, cur.source);
  }

  /** A native color picker next to a color field. Named colors are shown as their hex value. */
  private colorSwatch(parent: HTMLElement, f: PropertyField, onPick: (hex: string) => void): void {
    const picker = el(parent, "input", { type: "color", cls: "zyxdraw-prop-color", attr: { "aria-label": "Pick a color" } });
    const shown = f.value || (f.placeholder ?? "").replace(/ \(style\)$/, "");
    const hex = colorToHex(shown);
    picker.value = hex ?? "#000000";
    if (!hex) picker.classList.add("is-none");
    picker.addEventListener("change", () => onPick(picker.value));
  }

  /** Suggestions for fields that name things: shapes, styles, clips, gradients, patterns. Returns datalist ids. */
  private datalists(result: CompileResult): Record<string, string> {
    const make = (key: string, values: string[]): [string, string] => {
      const id = `zyxdraw-list-${key}-${Math.random().toString(36).slice(2)}`;
      const dl = el(this.el, "datalist", { attr: { id } });
      for (const v of [...new Set(values)].sort()) el(dl, "option", { value: v });
      return [key, id];
    };
    const shapes = allShapes(result.scene).filter((s) => !s.generated && s.name).map((s) => s.path);
    const styles = result.tree.statements.filter((s) => s.kind === "style" && s.name).map((s) => s.name!);
    const clips = result.tree.statements.filter((s) => s.kind === "clipDef" && s.name).map((s) => s.name!);
    const paints = result.tree.statements.filter((s) => (s.kind === "gradientDef" || s.kind === "patternDef") && s.name).map((s) => s.name!);
    return Object.fromEntries([make("shapes", shapes), make("styles", styles), make("clips", clips), make("paints", paints), make("shadow", ["yes", "no", "2", "4", "8"])]);
  }

  private commit(path: string | null, name: string, value: string): void {
    const cur = this.host.current();
    if (!cur) return;
    if (hasSyntaxErrors(cur.result)) {
      this.ui.notice("ZyxDraw: fix the syntax errors in the text first");
      this.render();
      return;
    }
    const target = { source: cur.source, scene: cur.result.scene, tree: cur.result.tree, diagnostics: cur.result.diagnostics };
    const edit = setProperty(target, path, name, value);
    if (edit.edits.length === 0 && edit.notices.length > 0) {
      for (const n of edit.notices) this.ui.notice(`ZyxDraw: ${n}`);
      this.render();
      return;
    }
    this.host.apply(edit, cur.source);
  }
}

function listFor(f: PropertyField): string | null {
  if (f.name === "style") return "styles";
  if (f.name === "clip-path") return "clips";
  if (f.kind === "paint") return "paints";
  if (f.kind === "shadow") return "shadow";
  if (f.kind === "ref" || f.kind === "anchorX" || f.kind === "anchorY") return "shapes";
  return null;
}
