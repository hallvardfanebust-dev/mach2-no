// A way to work out a problem the player finds hard, built on facts they know: 6 × 7 = 5 × 7 + 7.

import { TUNING } from "./tuning.js";
import { levelExists } from "./levels.js";

const BY_FACTOR = {
  9: ["nine", (n) => [TUNING.hintNineBase * n, n]],
  4: ["four", (n) => [2 * n, 4 * n]],
  3: ["three", (n) => [2 * n, n]],
  6: ["six", (n) => [5 * n, n]],
  8: ["eight", (n) => [2 * n, 4 * n, 8 * n]],
};

/**
 * The hint for a fact, or null: { kind, other, parts }. `kind` is the last part of its text's name, as "hint.nine",
 * `other` the factor that is not split, and `parts` the numbers the hint shows, in order.
 */
export function hint(fact) {
  const has = (factor) => fact.smaller === factor || fact.larger === factor;
  if (TUNING.factorsWithoutHint.some(has)) return null;
  const factor = TUNING.hintFactorOrder.find(has);
  if (factor === undefined) return null;
  const other = fact.smaller === factor ? fact.larger : fact.smaller;
  const [kind, parts] = BY_FACTOR[factor];
  return { kind, other, parts: parts(other) };
}

/** Whether the screen after a failed round shows the hint: only on the levels with lives. */
export function showsHintOnSummary(level) {
  return levelExists(level) && TUNING.livesPerLevel[level - 1] > 0;
}
