// The levels, which of them are open, and how they look on the path and the level card.
// `summary` is the player's progress from summary.js.

import { TUNING, range } from "./tuning.js";

export const LEVEL_NUMBERS = Object.freeze(range(1, TUNING.levelCount));

export function levelExists(number) {
  return Number.isSafeInteger(number) && number >= 1 && number <= TUNING.levelCount;
}

/** A level as it is played. `practice` is «Play without timer»: no limit, and always three lives. */
export function level(number, { practice = false } = {}) {
  if (!levelExists(number)) throw new Error(`No level ${number}`);
  return Object.freeze({
    number,
    timeLimitMs: practice ? null : TUNING.baseTimeMs[number - 1],
    isPractice: practice,
    machHundredths: TUNING.machHundredths[number - 1],
    lives: practice ? TUNING.untimedPlayLives : TUNING.livesPerLevel[number - 1],
    hasLives: true,
  });
}

/** «Practice» from Levels: no limit and no lives. Its rounds are never saved. */
export function freePractice() {
  return Object.freeze({ ...level(1, { practice: true }), hasLives: false });
}

/** Why a level cannot be played: "noSuchLevel" or "needsPreviousLevel". Null when it is open. */
export function lockReason(number, summary) {
  if (!levelExists(number)) return "noSuchLevel";
  return number === 1 || summary.passedLevels.has(number - 1) ? null : "needsPreviousLevel";
}

/**
 * The level the main button opens: the first open level not passed; when all are passed, the first with fewer than
 * three stars; when all have three, the highest open level.
 */
export function nextLevel(summary) {
  const open = LEVEL_NUMBERS.filter((number) => lockReason(number, summary) === null);
  return open.find((number) => !summary.passedLevels.has(number))
    ?? open.find((number) => (summary.bestStars.get(number) ?? 0) < TUNING.maxStars)
    ?? open[open.length - 1];
}

/**
 * How each level looks on the path, from level 1: { state, stars }. The states are "passed", "current" and
 * "notOpenYet". `stars` is null when the level is not passed.
 */
export function pathStates(summary) {
  const current = nextLevel(summary);
  return LEVEL_NUMBERS.map((number) => {
    const stars = summary.passedLevels.has(number) ? summary.bestStars.get(number) ?? 0 : null;
    if (number === current) return { state: "current", stars };
    if (lockReason(number, summary) !== null || stars === null) return { state: "notOpenYet", stars: null };
    return { state: "passed", stars };
  });
}

/** What the level card shows. Null for a level that does not exist. */
export function levelCard(number, summary) {
  if (!levelExists(number)) return null;
  const reason = lockReason(number, summary);
  const isPassed = summary.passedLevels.has(number);
  const average = summary.bestAverageMs.get(number);
  const correct = summary.bestCorrectCount.get(number);
  let record = null;
  if (isPassed && average !== undefined) record = { kind: "fastestAverage", ms: average };
  else if (correct !== undefined) record = { kind: "mostCorrect", count: correct };
  return {
    level: level(number),
    lockReason: reason,
    isOpen: reason === null,
    levelToPassFirst: reason === "needsPreviousLevel" ? number - 1 : null,
    bestStars: isPassed ? summary.bestStars.get(number) ?? 0 : null,
    record,
  };
}
