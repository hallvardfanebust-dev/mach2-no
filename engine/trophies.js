// Which trophies a player has earned. The names are the same as in the iPhone app, in the order they are shown.

import { TUNING } from "./tuning.js";
import { factPool } from "./facts.js";
import { EMPTY_HISTORY, isMastered, mastery } from "./history.js";
import { dailyStreak } from "./days.js";
import { LEVEL_NUMBERS } from "./levels.js";

/** The names are saved with the player's progress, so they can never change. */
export const TROPHIES = Object.freeze([
  "first_level", "small_mach1", "stars_free", "streak_answers_100", "all_green_small", "daily_7", "daily_30", "daily_60",
]);

/** Every trophy the summary qualifies for, also those the player already has. */
export function earnedTrophies(summary, today) {
  const earned = new Set();
  if (summary.passedLevels.size > 0) earned.add("first_level");
  if (summary.passedLevels.has(TUNING.mach1Level)) earned.add("small_mach1");
  if (LEVEL_NUMBERS.every((number) => summary.bestStars.get(number) === TUNING.maxStars)) earned.add("stars_free");
  if (summary.correctRun >= TUNING.correctRunTrophyTarget) earned.add("streak_answers_100");

  // The 45 facts without ×1.
  const isGreen = (fact) => isMastered(mastery(summary.histories.get(fact.key) ?? EMPTY_HISTORY));
  if (factPool(TUNING.levelCount).every(isGreen)) earned.add("all_green_small");

  const streak = dailyStreak(summary.activeDays, today);
  for (const [trophy, days] of Object.entries(TUNING.dailyStreakTrophyDays)) {
    if (streak >= days) earned.add(trophy);
  }
  return earned;
}
