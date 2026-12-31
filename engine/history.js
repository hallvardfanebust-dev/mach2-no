// The last answers to one fact, how often it should come up, and its colour in the mastery map.
// A history is a list of records, oldest first: { ms, limitMs } for a correct answer, MISS for a wrong one or a time-out.

import { TUNING, ratioIsAtMost } from "./tuning.js";

export const MISS = Object.freeze({ isMiss: true });
/** How a miss is written in saved data. */
export const MISS_MARKER = -1;

export const EMPTY_HISTORY = Object.freeze([]);

export function correctRecord(ms, limitMs) {
  return Object.freeze({ ms, limitMs });
}

/** The history with one more answer. Only the last five are kept. */
export function withRecord(history, record) {
  return [...history, record].slice(-TUNING.historyLength);
}

/** Rebuilds a history from saved lists. Damaged values are dropped and never stop the game. */
export function historyFromStored(msValues, limitMsValues) {
  if (!Array.isArray(msValues) || !Array.isArray(limitMsValues)) return EMPTY_HISTORY;
  const isTime = (value) => Number.isSafeInteger(value) && value >= 0 && value <= TUNING.maxStoredAnswerMs;
  const records = [];
  for (let i = 0; i < Math.min(msValues.length, limitMsValues.length); i += 1) {
    const ms = msValues[i], limitMs = limitMsValues[i];
    if (ms === MISS_MARKER || limitMs === MISS_MARKER) records.push(MISS);
    else if (isTime(ms) && isTime(limitMs) && limitMs > 0) records.push(correctRecord(ms, limitMs));
  }
  return records.slice(-TUNING.historyLength);
}

export function storedMs(history) {
  return history.map((record) => (record === MISS ? MISS_MARKER : record.ms));
}

export function storedLimitMs(history) {
  return history.map((record) => (record === MISS ? MISS_MARKER : record.limitMs));
}

function counts(history) {
  let misses = 0, slowAnswers = 0;
  for (const record of history) {
    if (record === MISS) misses += 1;
    else if (!ratioIsAtMost(record.ms, record.limitMs, TUNING.slowRatio)) slowAnswers += 1;
  }
  return { misses, slowAnswers };
}

/** Answered at least three times, with no miss and no slow answer among the last five. */
export function isKnown(history) {
  if (history.length < TUNING.knownFactMinimumAnswers) return false;
  const { misses, slowAnswers } = counts(history);
  return misses === 0 && slowAnswers === 0;
}

/**
 * How likely a fact is to be drawn: more after misses and slow answers. A fact the player knows weighs more the longer
 * since it was last seen; `daysSinceSeen` is null when that is not known or should not count.
 */
export function weight(history, daysSinceSeen = null) {
  if (daysSinceSeen !== null && isKnown(history)) {
    if (daysSinceSeen >= TUNING.longUnseenDays) return Math.min(TUNING.maxWeight, TUNING.longUnseenWeight);
    if (daysSinceSeen >= TUNING.unseenDays) return Math.min(TUNING.maxWeight, TUNING.unseenWeight);
  }
  const { misses, slowAnswers } = counts(history);
  return Math.min(TUNING.maxWeight,
    TUNING.baseWeight + TUNING.weightPerMiss * misses + TUNING.weightPerSlowAnswer * slowAnswers);
}

export const MASTERY_LEVELS = Object.freeze(
  ["notEnoughAnswers", "needsPractice", "gettingThere", "almost", "mastered", "lightning"]);

/** The colour of a fact in the mastery map, from the last five answers. */
export function mastery(history) {
  if (history.length < TUNING.masteryMinimumAnswers) return "notEnoughAnswers";
  const times = history.filter((record) => record !== MISS).map((record) => record.ms).sort((a, b) => a - b);
  if (times.length === 0) return "needsPractice";
  const middle = Math.floor(times.length / 2);
  // Twice the median, so an even count is never halved.
  const doubledMedian = times.length % 2 === 0 ? times[middle - 1] + times[middle] : 2 * times[middle];
  const isWithinMs = (limitMs) => doubledMedian <= 2 * limitMs;
  const isWithin = (level) => isWithinMs(TUNING.baseTimeMs[level - 1]);
  const misses = history.length - times.length;
  if (misses === 0 && isWithinMs(TUNING.lightningMs)) return "lightning";
  if (misses === 0 && isWithin(TUNING.masteredMasteryLevel)) return "mastered";
  if (misses === 0 && isWithin(TUNING.almostMasteryLevel)) return "almost";
  if (misses <= TUNING.gettingThereMaxMisses && isWithin(TUNING.gettingThereMasteryLevel)) return "gettingThere";
  return "needsPractice";
}

/** The green squares. */
export function isMastered(level) {
  return level === "mastered" || level === "lightning";
}

/** The level whose time limit a colour stands for, for the legend. Null for the colours without one. */
export function masteryLimitLevel(level) {
  return {
    mastered: TUNING.masteredMasteryLevel,
    almost: TUNING.almostMasteryLevel,
    gettingThere: TUNING.gettingThereMasteryLevel,
  }[level] ?? null;
}
