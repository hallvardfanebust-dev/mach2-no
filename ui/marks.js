// How right and wrong look: a symbol and words, never colour alone.

import { h } from "./dom.js";
import { checkIcon, clockIcon, closeIcon } from "./icons.js";
import { hintText, t } from "./text.js";

export const correctMark = () => h("div", { class: "correct-mark", "aria-hidden": "true" }, h("span", { class: "mark-circle" }, checkIcon()));

/** «Wrong» or «Too late». */
export const missMark = (reason) => h("div", { class: "miss-mark" },
  h("span", { class: "mark-circle" }, reason === "timeOut" ? clockIcon() : closeIcon()),
  t(reason === "timeOut" ? "Too late" : "Wrong"));

/** «Tip» with the hint under it, or null for a fact without one. */
export function hintLine(fact) {
  const words = hintText(fact);
  return words === null ? null : h("div", { class: "hint" }, h("div", { class: "hint-title" }, t("Tip")), words);
}
