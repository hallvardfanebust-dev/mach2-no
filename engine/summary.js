// The player's progress, and the rows it is saved as.
//
// A summary is never changed: `applyRound` gives a new one. It can always be rebuilt from the saved rows with
// `summaryFromStored`, and then gives the same numbers.

import { TUNING, factorRanges, range } from "./tuning.js";
import { factFromKey, factPool, multiplication } from "./facts.js";
import {
  EMPTY_HISTORY, MISS, correctRecord, historyFromStored, isMastered, mastery, storedLimitMs, storedMs, withRecord,
} from "./history.js";
import { daysBetween, isValidDay, localDay } from "./days.js";
import { levelExists } from "./levels.js";
import { addSavedRound, answersOf, averageMs, averageRatioPermille, correctRunAfter, isMiss, runFields, stars } from "./result.js";
import { TROPHIES, earnedTrophies } from "./trophies.js";

/** The name of the times table in every saved row. The database needs it, so it can never change. */
const TABLE = "small";

export function emptySummary() {
  return {
    /** Fact key → history. */
    histories: new Map(),
    /** Fact key → when it was last answered in a round with a limit, in milliseconds. */
    lastSeen: new Map(),
    /** Day → green squares after that day's last round. */
    masteryDays: new Map(),
    /** The next four are by level number. */
    passedLevels: new Set(),
    bestStars: new Map(),
    bestAverageMs: new Map(),
    bestCorrectCount: new Map(),
    /** Days with at least one round, practice included. */
    activeDays: new Set(),
    /** Right answers in a row across rounds with a limit. */
    correctRun: 0,
    trophies: new Set(),
  };
}

function copy(summary) {
  return {
    histories: new Map(summary.histories),
    lastSeen: new Map(summary.lastSeen),
    masteryDays: new Map(summary.masteryDays),
    passedLevels: new Set(summary.passedLevels),
    bestStars: new Map(summary.bestStars),
    bestAverageMs: new Map(summary.bestAverageMs),
    bestCorrectCount: new Map(summary.bestCorrectCount),
    activeDays: new Set(summary.activeDays),
    correctRun: summary.correctRun,
    trophies: new Set(summary.trophies),
  };
}

const raise = (map, key, value) => map.set(key, Math.max(map.get(key) ?? 0, value));
const lower = (map, key, value) => map.set(key, Math.min(map.get(key) ?? Infinity, value));

// MARK: The mastery map

/** The rows and columns of the mastery map, as [first, last]. ×1 is never in it. */
export function masteryRanges() {
  const [rows, columns] = factorRanges(TUNING.timesOneLevels[1] + 1);
  return { rows, columns };
}

export function masteryOf(summary, fact) {
  return mastery(summary.histories.get(fact.key) ?? EMPTY_HISTORY);
}

/** The green squares, counted as squares: 3 × 7 and 7 × 3 are two. */
export function masteredSquares(summary) {
  const { rows, columns } = masteryRanges();
  let count = 0;
  for (const row of range(...rows)) {
    for (const column of range(...columns)) {
      if (isMastered(masteryOf(summary, multiplication(row, column)))) count += 1;
    }
  }
  return count;
}

export function squareCount() {
  const { rows, columns } = masteryRanges();
  return (rows[1] - rows[0] + 1) * (columns[1] - columns[0] + 1);
}

/** Days since each fact was last seen, for drawing a round: a function from fact to days, or null if never seen. */
export function daysSinceSeen(summary, now) {
  const today = localDay(now);
  return (fact) => {
    const time = summary.lastSeen.get(fact.key);
    return time === undefined ? null : daysBetween(localDay(time), today);
  };
}

// MARK: After a round

/**
 * Adds a finished round that ended at `time`, in milliseconds. Gives the new summary and the trophies it unlocked.
 * An aborted round changes nothing. Practice only counts for days in a row.
 */
export function applyRound(summary, result, time) {
  if (result.outcome === "aborted") return { summary, newTrophies: [] };
  const next = copy(summary);
  const day = localDay(time);
  next.activeDays.add(day);

  if (result.limitMs !== null) {
    const { level } = result;
    // In the order they happened, so a fact missed and then answered later in the round ends on the answer.
    for (const event of result.events) {
      const record = isMiss(event) ? MISS : correctRecord(event.ms, result.limitMs);
      next.histories.set(event.fact.key, withRecord(next.histories.get(event.fact.key) ?? EMPTY_HISTORY, record));
      next.lastSeen.set(event.fact.key, time);
    }
    next.masteryDays.set(day, masteredSquares(next));
    raise(next.bestCorrectCount, level, answersOf(result).length);

    if (result.outcome === "passed") {
      next.passedLevels.add(level);
      const count = stars(result), average = averageMs(result);
      if (count !== null) raise(next.bestStars, level, count);
      if (average !== null) lower(next.bestAverageMs, level, average);
    }
  }

  // The trophy for right answers in a row is judged on the longest run during the round.
  const run = correctRunAfter(summary.correctRun, result);
  next.correctRun = run.reached;
  const earned = earnedTrophies(next, day);
  next.correctRun = run.remaining;
  const newTrophies = TROPHIES.filter((trophy) => earned.has(trophy) && !summary.trophies.has(trophy)
    && (!result.isPractice || trophy in TUNING.dailyStreakTrophyDays));
  for (const trophy of newTrophies) next.trophies.add(trophy);
  return { summary: next, newTrophies };
}

// MARK: Saved rows

/**
 * The rows to save after a round: { attempt, facts, masteryDay }. `summary` already includes the round. Null for an
 * aborted round. A row in `facts` or `masteryDay` replaces the saved one with the same fact, or day.
 */
export function rowsToSave(result, summary, time) {
  if (result.outcome === "aborted") return null;
  const { isPractice } = result;
  const day = localDay(time);
  const attempt = {
    variant: TABLE,
    level: result.level,
    isPractice,
    createdAt: time,
    localDay: day,
    outcome: result.outcome,
    correctCount: answersOf(result).length,
    averageMs: isPractice ? null : averageMs(result),
    averageRatioPermille: averageRatioPermille(result),
    stars: stars(result) ?? 0,
    ...runFields(result),
  };
  if (isPractice) return { attempt, facts: [], masteryDay: null };
  const facts = [...new Set(result.events.map((event) => event.fact))].map((fact) => {
    const history = summary.histories.get(fact.key) ?? EMPTY_HISTORY;
    return {
      variant: TABLE, factKey: fact.key, msValues: storedMs(history), limitMsValues: storedLimitMs(history), lastSeen: time,
    };
  });
  return { attempt, facts, masteryDay: { variant: TABLE, localDay: day, masteredSquares: summary.masteryDays.get(day) } };
}

const isNumber = (value) => typeof value === "number" && Number.isFinite(value);
const clamp = (value, top) => (isNumber(value) ? Math.min(Math.max(Math.trunc(value), 0), top) : 0);
const inRound = (value) => clamp(value, TUNING.problemsPerRound);
const rowsIn = (rows) => (Array.isArray(rows) ? rows.filter((row) => row !== null && typeof row === "object") : []);

/**
 * The summary the saved rows give. Rows that are damaged or from another version of the game are skipped or brought
 * within their limits, so saved data can never stop the game.
 */
export function summaryFromStored({ attempts, facts, trophies, masteryDays } = {}) {
  const summary = emptySummary();

  let run = { run: 0, best: 0 };
  const rounds = rowsIn(attempts).filter((row) => isNumber(row.createdAt)).sort((a, b) => a.createdAt - b.createdAt);
  for (const row of rounds) {
    if (row.variant !== TABLE || !levelExists(row.level)) continue;
    if (row.outcome !== "passed" && row.outcome !== "failed") continue;
    if (isValidDay(row.localDay)) summary.activeDays.add(row.localDay);
    if (row.isPractice) continue;

    const { level } = row, correctCount = inRound(row.correctCount);
    raise(summary.bestCorrectCount, level, correctCount);
    run = addSavedRound(run, {
      outcome: row.outcome,
      isPractice: false,
      correctCount,
      fields: {
        livesUsed: inRound(row.livesUsed),
        correctBeforeFirstMiss: inRound(row.correctBeforeFirstMiss),
        correctAfterLastMiss: inRound(row.correctAfterLastMiss),
        longestRun: inRound(row.longestRun),
      },
    });
    if (row.outcome === "passed") {
      summary.passedLevels.add(level);
      const count = clamp(row.stars, TUNING.maxStars);
      if (count > 0) raise(summary.bestStars, level, count);
      if (isNumber(row.averageMs) && row.averageMs >= 0) lower(summary.bestAverageMs, level, row.averageMs);
    }
  }
  summary.correctRun = run.run;

  // If a fact has two rows, the one seen last counts.
  const newest = new Map();
  for (const row of rowsIn(facts)) {
    if (row.variant !== TABLE || !isNumber(row.lastSeen)) continue;
    const fact = factFromKey(row.factKey);
    if (!fact || !factPool(1).includes(fact)) continue;
    const existing = newest.get(fact.key);
    if (!existing || existing.lastSeen < row.lastSeen) newest.set(fact.key, row);
  }
  for (const [key, row] of newest) {
    const history = historyFromStored(row.msValues, row.limitMsValues);
    if (history.length === 0) continue;
    summary.histories.set(key, history);
    summary.lastSeen.set(key, row.lastSeen);
  }

  for (const row of rowsIn(trophies)) {
    if (TROPHIES.includes(row.trophyID)) summary.trophies.add(row.trophyID);
  }

  // Two rows for one day keep the larger number.
  for (const row of rowsIn(masteryDays)) {
    if (row.variant !== TABLE || !isValidDay(row.localDay)) continue;
    raise(summary.masteryDays, row.localDay, clamp(row.masteredSquares, squareCount()));
  }
  return summary;
}
