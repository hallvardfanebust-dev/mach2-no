// Every number in the game rules, copied from GameTuning.swift. No other file hard-codes these values.
// Times are whole milliseconds. Left out: speech, the reminder and the graph, which the web version does not have.

export const TUNING = Object.freeze({
  // Round
  problemsPerRound: 25,
  countdownMs: 3000,
  wrongAnswerDisplayMs: 400,
  revealMs: 1000,
  correctAnswerDisplayMs: 700,
  pauseBeforeNextProblemMs: 0,
  progressMilestoneStep: 5,

  // Levels
  levelCount: 10,
  baseTimeMs: [30000, 20000, 10000, 8000, 7000, 6000, 5000, 4000, 3500, 3000],
  machHundredths: [10, 15, 30, 38, 43, 50, 60, 75, 86, 100],
  livesPerLevel: [3, 3, 2, 2, 1, 1, 1, 0, 0, 0],
  untimedPlayLives: 3,
  mach1Level: 10,

  // The times table
  timesOneLevels: [1, 1],
  factors: [1, 10],

  // Practice from Levels
  practiceFirstFactors: [1, 5],
  practiceTables: [2, 10],

  // Hints
  hintFactorOrder: [9, 4, 3, 6, 8],
  factorsWithoutHint: [1, 2, 5, 10],
  hintNineBase: 10,

  // How often a fact is drawn
  historyLength: 5,
  maxStoredAnswerMs: 600000,
  baseWeight: 1,
  weightPerMiss: 0.5,
  weightPerSlowAnswer: 0.25,
  maxWeight: 3,
  knownFactMinimumAnswers: 3,
  unseenDays: 3,
  unseenWeight: 1.5,
  longUnseenDays: 7,
  longUnseenWeight: 2,
  slowRatio: [3, 4],

  // Stars
  maxStars: 3,
  maxStarsAfterLifeUsed: 2,
  threeStarRatio: [1, 2],
  twoStarRatio: [3, 4],

  // Mastery map
  masteryMinimumAnswers: 3,
  /** «Lightning fast» has its own limit. The other colours use the limit of a level. */
  lightningMs: 2000,
  masteredMasteryLevel: 10,
  almostMasteryLevel: 8,
  gettingThereMasteryLevel: 6,
  gettingThereMaxMisses: 1,

  // Days in a row and trophies
  freezesPerWeek: 1,
  correctRunTrophyTarget: 100,
  dailyStreakTrophyDays: { daily_7: 7, daily_30: 30, daily_60: 60 },

  // The player's name, in characters
  profileNameLength: [1, 20],
});

/** Whether this many correct answers in a round reach one of the progress effects. */
export function isProgressMilestone(correct) {
  return correct > 0 && correct < TUNING.problemsPerRound && correct % TUNING.progressMilestoneStep === 0;
}

/** Whether value / total is at most the fraction [numerator, denominator], exactly, with whole numbers. */
export function ratioIsAtMost(value, total, [numerator, denominator]) {
  return value * denominator <= numerator * total;
}

/** The first and last factor a level draws from, for each side of ×. ×1 is only on level 1. */
export function factorRanges(level) {
  const [first, last] = TUNING.factors;
  const withTimesOne = level >= TUNING.timesOneLevels[0] && level <= TUNING.timesOneLevels[1];
  const factors = withTimesOne ? [first, last] : [first + 1, last];
  return [factors, factors];
}

/** The whole numbers from first to last, both included. */
export function range(first, last) {
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => first + i);
}
