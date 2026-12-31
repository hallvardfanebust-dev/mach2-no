// The level card: the time, the lives, the best result, and the buttons that start a round.

import { TUNING } from "../engine/tuning.js";
import { levelCard } from "../engine/levels.js";
import { button, h, roundButton } from "./dom.js";
import { closeIcon, lockIcon, stopwatchIcon } from "./icons.js";
import { levelName, numbers, secondsText, t } from "./text.js";

const row = (label, ...value) => h("div", { class: "card-row" }, h("dt", {}, label), h("dd", {}, ...value));
const outOf = (count, total) => t("%@ of %@", numbers.whole(count), numbers.whole(total));

/** `onStart` gets whether the round is «Play without timer». */
export function levelCardSheet({ number, summary, onStart, onClose }) {
  const card = levelCard(number, summary);
  const { level, record } = card;
  const results = card.isOpen ? [
    card.bestStars === null ? null : row(t("Best stars"), outOf(card.bestStars, TUNING.maxStars)),
    record === null ? null : row(t("Record"), record.kind === "fastestAverage"
      ? t("%@ s average", numbers.seconds(record.ms)) : outOf(record.count, TUNING.problemsPerRound)),
  ].filter(Boolean) : [];
  const start = button("start-button", t("Start"), () => onStart(false));
  const element = h("section", { class: "card", role: "dialog", "aria-modal": "true", "aria-label": levelName(number) },
    roundButton(closeIcon(), t("Close"), onClose, { class: "round-button card-close" }),
    h("h1", {}, levelName(number)),
    h("dl", { class: "card-rows" },
      row(t("Time per problem"), stopwatchIcon(), secondsText(level.timeLimitMs)),
      level.lives > 0 ? row(t("Lives"), numbers.whole(level.lives)) : null),
    results.length > 0 ? h("dl", { class: "card-rows" }, ...results) : null,
    card.isOpen ? null : h("p", { class: "card-rows card-lock" }, lockIcon(), t("Pass level %@ first", numbers.whole(card.levelToPassFirst))),
    card.isOpen ? start : null,
    card.isOpen ? button("glass-button", t("Play without timer"), () => onStart(true)) : null);
  return { element, focus: card.isOpen ? start : element.firstChild };
}
