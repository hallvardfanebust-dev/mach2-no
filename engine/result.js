// What a finished round gives: stars, the run of right answers, and what the screen after the round shows.
// `result` is what Round.result gives.

import { TUNING, ratioIsAtMost } from "./tuning.js";
import { lockReason } from "./levels.js";

export const isMiss = (event) => event.reason !== undefined;

export function answersOf(result) {
  return result.events.filter((event) => !isMiss(event));
}

function totalMs(answers) {
  return answers.reduce((sum, answer) => sum + answer.ms, 0);
}

/** Average time of the right answers in whole milliseconds, rounded down. Null without right answers. */
export function averageMs(result) {
  const answers = answersOf(result);
  return answers.length === 0 ? null : Math.floor(totalMs(answers) / answers.length);
}

/** The average of time divided by limit, in thousandths, rounded down. Null in practice and without right answers. */
export function averageRatioPermille(result) {
  const answers = answersOf(result);
  if (result.limitMs === null || answers.length === 0) return null;
  return Math.floor((totalMs(answers) * 1000) / (result.limitMs * answers.length));
}

/** 1–3 stars for a passed round with a limit, otherwise null. At most two when a life was used. */
export function stars(result) {
  const answers = answersOf(result);
  if (result.outcome !== "passed" || result.limitMs === null || answers.length === 0) return null;
  const total = totalMs(answers), budget = result.limitMs * answers.length;
  let count = TUNING.maxStars - 2;
  if (ratioIsAtMost(total, budget, TUNING.threeStarRatio)) count = TUNING.maxStars;
  else if (ratioIsAtMost(total, budget, TUNING.twoStarRatio)) count = TUNING.maxStars - 1;
  return result.livesUsed > 0 ? Math.min(count, TUNING.maxStarsAfterLifeUsed) : count;
}

/** The numbers a saved round keeps, so the run of right answers across rounds can be rebuilt later. */
export function runFields(result) {
  let current = 0, longestRun = 0, beforeFirstMiss = null;
  for (const event of result.events) {
    if (isMiss(event)) {
      beforeFirstMiss ??= current;
      current = 0;
    } else {
      current += 1;
      longestRun = Math.max(longestRun, current);
    }
  }
  return {
    livesUsed: result.livesUsed,
    correctBeforeFirstMiss: beforeFirstMiss ?? current,
    correctAfterLastMiss: current,
    longestRun,
  };
}

/**
 * The run of right answers across rounds after this one. `reached` is the longest during the round, which the trophy
 * is judged on; `remaining` is carried into the next round. Practice changes nothing.
 */
export function correctRunAfter(run, result) {
  if (result.isPractice || result.outcome === "aborted") return { reached: run, remaining: run };
  let current = run, longest = run;
  for (const event of result.events) {
    current = isMiss(event) ? 0 : current + 1;
    longest = Math.max(longest, current);
  }
  return { reached: longest, remaining: current };
}

/** The run after one more saved round: { run, best }. */
export function addSavedRound({ run, best }, { outcome, isPractice, correctCount, fields }) {
  if (isPractice || outcome === "aborted") return { run, best };
  if (outcome === "failed" || fields.livesUsed > 0) {
    return {
      run: fields.correctAfterLastMiss,
      best: Math.max(best, run + fields.correctBeforeFirstMiss, fields.longestRun),
    };
  }
  return { run: run + correctCount, best: Math.max(best, run + correctCount) };
}

/** Milliseconds as whole tenths of a second, rounded as the screen shows them. */
export function shownTenths(ms) {
  return ms >= 0 ? Math.floor((ms + 50) / 100) : -Math.floor((-ms + 50) / 100);
}

/**
 * What the screen after a round shows. `before` is the summary from before the round. Null for an aborted round,
 * which has no such screen. `screen` is "celebration", "summary" or "practiceEnd".
 */
export function roundEndReport(result, before) {
  if (result.outcome === "aborted") return null;
  const { isPractice, level } = result;
  const screen = isPractice ? "practiceEnd" : result.outcome === "passed" ? "celebration" : "summary";
  const correctCount = answersOf(result).length;
  const average = isPractice ? null : averageMs(result);
  const previousCount = isPractice ? null : before.bestCorrectCount.get(level) || null;
  const previousAverage = isPractice ? null : before.bestAverageMs.get(level) ?? null;
  let nextLevel = null;
  if (screen === "celebration") {
    const after = { ...before, passedLevels: new Set([...before.passedLevels, level]) };
    if (lockReason(level + 1, after) === null) nextLevel = level + 1;
  }
  return {
    screen,
    level,
    correctCount,
    livesUsed: result.livesUsed,
    failureReason: result.failureReason,
    missedFact: result.missedFact,
    stars: stars(result),
    averageMs: average,
    // «Your record is 0» is no record to show, so 0 gives null.
    previousBestCorrectCount: previousCount,
    previousBestAverageMs: previousAverage,
    nextLevel,
    isNewBestCorrectCount: screen === "summary" && previousCount !== null && correctCount > previousCount,
    isNewBestAverage: screen === "celebration" && previousAverage !== null && average !== null
      && shownTenths(average) < shownTenths(previousAverage),
  };
}
