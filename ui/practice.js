// «Choose problems»: what «Practice» asks.

import { TUNING, factorRanges, range } from "../engine/tuning.js";
import { h, secondaryButton } from "./dom.js";
import { sheetScreen } from "./sheet.js";
import { numbers, t } from "./text.js";

/** `onChoose` gets a choice for `practiceQueue`. */
export function practiceScreen({ onChoose, onClose }) {
  const [first, last] = TUNING.practiceFirstFactors.map(numbers.whole);
  const span = `${first}⁠–⁠${last}`;
  const all = factorRanges(TUNING.mach1Level).flat().map(numbers.whole);
  const firstFive = secondaryButton(`${span} × ${span}`, () => onChoose({ kind: "firstFive" }));
  firstFive.setAttribute("aria-label", t("practice.firstFive.spoken", first, last, first, last));
  const mixed = secondaryButton(t("practice.allMixed", ...all), () => onChoose({ kind: "smallTableMixed" }));
  mixed.setAttribute("aria-label", t("practice.allMixed.spoken", ...all));
  const tables = range(...TUNING.practiceTables).map((table) =>
    secondaryButton(t("%@ times table", numbers.whole(table)), () => onChoose({ kind: "table", table })));
  return sheetScreen({
    className: "practice", title: t("Choose problems"), onClose,
    content: [firstFive, h("h2", {}, t("One times table, in order")), h("div", { class: "table-grid" }, ...tables), mixed],
  });
}
