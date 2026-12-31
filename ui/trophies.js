// The trophies.

import { TUNING, factorRanges } from "../engine/tuning.js";
import { TROPHIES } from "../engine/trophies.js";
import { h } from "./dom.js";
import { sheetScreen } from "./sheet.js";
import { counted, numbers, t } from "./text.js";
import { trophyDrawing, trophyName } from "./trophy.js";

/** As on iPhone: trophies of one kind share a row. */
const ROWS = [["first_level", "small_mach1"], ["stars_free"], ["streak_answers_100", "all_green_small"], ["daily_7", "daily_30", "daily_60"]];

function condition(id) {
  if (id === "first_level") return t("Pass a round");
  if (id === "small_mach1") return t("Pass level %@", numbers.whole(TUNING.mach1Level));
  if (id === "stars_free") {
    return t("%@ stars on levels %@", numbers.whole(TUNING.maxStars), [1, TUNING.levelCount].map(numbers.whole).join("⁠–⁠"));
  }
  if (id === "streak_answers_100") return counted("%lld right answers in a row", TUNING.correctRunTrophyTarget);
  if (id === "all_green_small") {
    return t("trophy.allGreenSmall.condition", ...factorRanges(TUNING.mach1Level).flat().map(numbers.whole));
  }
  return counted("Play %lld days in a row", TUNING.dailyStreakTrophyDays[id]);
}

export function trophiesScreen({ summary, onClose }) {
  const earned = TROPHIES.filter((id) => summary.trophies.has(id));
  const tile = (id) => {
    const isEarned = summary.trophies.has(id);
    return h("li", { class: isEarned ? "trophy-tile earned" : "trophy-tile", "data-trophy": id },
      trophyDrawing(id, isEarned),
      h("div", { class: "trophy-name" }, trophyName(id)),
      h("div", { class: "spoken" }, t(isEarned ? "earned" : "locked")),
      isEarned ? null : h("div", { class: "trophy-condition" }, condition(id)));
  };
  return sheetScreen({
    className: "trophies", title: t("Trophies"), onClose,
    subtitle: t("%@ of %@", numbers.whole(earned.length), numbers.whole(TROPHIES.length)),
    content: ROWS.map((row) => h("ul", { class: "trophy-row" }, ...row.map(tile))),
  });
}
