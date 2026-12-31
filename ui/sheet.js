// A screen over Levels with a heading and a close button, as the sheets on iPhone.

import { h, roundButton } from "./dom.js";
import { closeIcon } from "./icons.js";
import { t } from "./text.js";

/** `actions` stand before the close button. Without `onClose` there is no way out but the screen's own buttons. */
export function sheetScreen({ className, title, subtitle, actions = [], content, footer, onClose }) {
  const heading = h("h1", { tabindex: "-1" }, title);
  const element = h("div", { class: `screen sheet ${className}` },
    h("header", { class: "sheet-header" },
      h("div", { class: "sheet-titles" }, heading, subtitle && h("p", { class: "sheet-subtitle" }, subtitle)),
      (actions.length > 0 || onClose) && h("div", { class: "sheet-buttons" }, ...actions, onClose && roundButton(closeIcon(), t("Close"), onClose))),
    h("main", { class: "sheet-scroller" }, h("div", { class: "sheet-body" }, ...content)),
    footer && h("footer", { class: "sheet-footer" }, footer));
  return {
    element,
    colour: "#120A36",
    layout() {},
    start: () => heading.focus({ preventScroll: true }),
    onBack: onClose,
    onKey(event) {
      if (event.key !== "Escape" || !onClose) return false;
      onClose();
      return true;
    },
  };
}
