/**
 * Help view (issue #42), shown in the Help tab of the right panel: short help for the tool in
 * use, from the table in `tool-help.ts`. It follows the tool even while hidden, but never opens
 * or switches tabs by itself.
 */
import type { PanelView } from "./panels.js";
import { TOOL_HELP, docsUrl, forPlatform, type Tool } from "./tool-help.js";
import { el } from "./el.js";
import type { EditorUi } from "./ui.js";

export class HelpView implements PanelView {
  readonly el: HTMLElement;
  private shown = false;
  private tool: Tool = "select";
  /** The tool the content was last drawn for (null: draw again). */
  private drawn: Tool | null = null;

  constructor(
    parent: HTMLElement,
    private readonly ui: EditorUi,
  ) {
    this.el = el(parent, "div", { cls: "zyxdraw-help" });
  }

  setShown(shown: boolean): void {
    this.shown = shown;
    if (shown) this.refresh();
  }

  /** The tool changed in the drawing area. */
  setTool(tool: Tool): void {
    this.tool = tool;
    this.refresh();
  }

  refresh(): void {
    if (!this.shown || this.drawn === this.tool) return;
    this.drawn = this.tool;
    const help = TOOL_HELP[this.tool];
    const text = (s: string) => forPlatform(s, this.ui.isMac);
    this.el.replaceChildren();
    el(this.el, "div", { cls: "zyxdraw-help-title", text: `${help.name} (${help.key})` });
    el(this.el, "div", { cls: "zyxdraw-help-about", text: text(help.about) });
    const list = el(this.el, "dl", { cls: "zyxdraw-help-steps" });
    for (const step of help.steps) {
      el(list, "dt", { text: text(step.how) });
      el(list, "dd", { text: text(step.does) });
    }
    el(this.el, "a", { cls: "zyxdraw-help-more", text: "More in the docs", href: docsUrl(this.tool), attr: { target: "_blank", rel: "noopener" } });
  }
}
