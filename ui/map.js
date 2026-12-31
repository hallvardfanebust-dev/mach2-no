// The mastery map: one square for each problem, coloured by the last answers. The graph on iPhone is not on the web.

import { factorRanges, TUNING, range } from "../engine/tuning.js";
import { multiplication } from "../engine/facts.js";
import { MASTERY_LEVELS, MISS, masteryLimitLevel } from "../engine/history.js";
import { masteryOf, masteryRanges } from "../engine/summary.js";
import { button, drawing, h } from "./dom.js";
import { checkIcon } from "./icons.js";
import { hintLine } from "./marks.js";
import { sheetScreen } from "./sheet.js";
import { numbers, t } from "./text.js";

const NAMES = {
  lightning: "web.mastery.lightning", mastered: "Mastered", almost: "Almost", gettingThere: "Getting there",
  needsPractice: "Needs more practice", notEnoughAnswers: "Not enough answers",
};
const LEGENDS = {
  mastered: "Mastered: fast enough for level %@, no wrong answers",
  almost: "Almost: fast enough for level %@, no wrong answers",
  gettingThere: "Getting there: fast enough for level %@, at most one wrong answer",
};

const planeMark = () => drawing("0 0 24 24",
  `<path d="M22 3 2 10.5 8.5 12.5ZM22 3 10 13.5 12 20Z" fill="#2D1BB8"/><path d="M22 3 8.5 12.5 10 13.5Z" fill="#8B5CFF"/>`, "icon");
const MARKS = { lightning: planeMark, mastered: checkIcon, needsPractice: () => h("span", {}, "!") };

const square = (level, tag = "span", props = {}) => h(tag, { class: `square ${level}`, ...props }, MARKS[level]?.());

/** The middle of the right times, or null without any. */
function usualMs(history) {
  const times = history.filter((record) => record !== MISS).map((record) => record.ms).sort((a, b) => a - b);
  if (times.length === 0) return null;
  const middle = Math.floor(times.length / 2);
  return times.length % 2 ? times[middle] : (times[middle - 1] + times[middle]) / 2;
}

/** «2», not «2,0», unless the limit in the rules is no longer a whole second. */
const wholeSeconds = (ms) => (ms % 1000 === 0 ? numbers.whole(ms / 1000) : numbers.seconds(ms));

export function mapScreen({ summary, onPractice, onClose }) {
  const { rows, columns } = masteryRanges();
  const detail = h("div", { class: "map-detail", role: "status" });
  const histories = summary.histories;
  const cellFacts = [];

  function choose(fact, row, column) {
    // 3 × 7 and 7 × 3 are the same fact, and both squares are marked.
    for (const other of cellFacts) other.cell.setAttribute("aria-pressed", String(other.fact.key === fact.key));
    const history = histories.get(fact.key) ?? [];
    const usual = usualMs(history), wrong = history.filter((record) => record === MISS).length;
    const words = masteryOf(summary, fact) === "notEnoughAnswers"
      ? t("Answers so far: %@", numbers.whole(history.length))
      : t("Usual time %@ s · wrong: %@ of the last %@", usual === null ? "–" : numbers.seconds(usual),
        numbers.whole(wrong), numbers.whole(history.length));
    detail.replaceChildren(h("strong", {}, `${numbers.whole(row)} × ${numbers.whole(column)} = ${numbers.whole(row * column)}`),
      h("div", {}, words), hintLine(fact) ?? "");
  }

  const head = (value) => h("span", { class: "map-head", "aria-hidden": "true" }, numbers.whole(value));
  const cells = range(...rows).flatMap((row) => [head(row), ...range(...columns).map((column) => {
    const fact = multiplication(row, column), level = masteryOf(summary, fact);
    const cell = square(level, "button", {
      type: "button", "aria-pressed": "false",
      "aria-label": `${t("%@ times %@", numbers.whole(row), numbers.whole(column))}, ${t(NAMES[level])}`,
    });
    cell.addEventListener("click", () => choose(fact, row, column));
    cellFacts.push({ cell, fact, level });
    return cell;
  })]);
  // Until a square has a colour, as on iPhone.
  const isEmpty = cellFacts.every(({ level }) => level === "notEnoughAnswers");
  detail.append(t(isEmpty ? "Play a few rounds, and the map fills up." : "Tap a square to see how fast you answer."));
  const grid = h("div", { class: "map-grid" }, h("span", {}), ...range(...columns).map(head), ...cells);
  grid.style.setProperty("--columns", columns[1] - columns[0] + 1);

  const legend = h("ul", { class: "legend" }, ...[...MASTERY_LEVELS].reverse().map((level) => {
    const limit = masteryLimitLevel(level);
    // No level has this limit, so the text gives the time itself.
    const words = level === "lightning" ? t("web.mastery.lightningLegend", wholeSeconds(TUNING.lightningMs))
      : limit === null
      ? t(level === "needsPractice" ? "Needs more practice" : "Not enough answers")
      : t(LEGENDS[level], numbers.whole(limit));
    return h("li", {}, square(level), words);
  }));

  return sheetScreen({
    className: "map", title: t("Mastery map"), onClose,
    subtitle: t("table.small", ...factorRanges(TUNING.mach1Level).flat().map(numbers.whole)),
    actions: [button("practice-button", t("levels.practiceButton"), onPractice)],
    content: [grid, detail, legend],
  });
}
