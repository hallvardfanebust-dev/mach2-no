// The problems left in a round, in the order they will be shown, and what «Practice» from Levels asks.

import { TUNING, range } from "./tuning.js";
import { randomBelow, randomBool, randomIndex, randomInt, shuffled } from "./random.js";
import { factPool, multiplication, problem } from "./facts.js";
import { EMPTY_HISTORY, weight } from "./history.js";
import { levelExists } from "./levels.js";

export class ProblemQueue {
  /**
   * With `keepsOrder`, «One times table, in order»: a problem paused comes back next, and one missed comes last.
   */
  constructor(problems, { keepsOrder = false } = {}) {
    this.problems = [...problems];
    this.keepsOrder = keepsOrder;
  }

  /**
   * Draws different facts, those the player finds hard more often, each shown in a random order.
   * `histories` is a Map from fact key to history. `daysSince(fact)` gives the days since the fact was last seen.
   */
  static draw(facts, histories, { daysSince = () => null, count = TUNING.problemsPerRound, generator }) {
    if (facts.length < count) throw new Error(`Only ${facts.length} facts, needs ${count}`);
    const candidates = facts.map((fact) => ({
      fact, weight: weight(histories.get(fact.key) ?? EMPTY_HISTORY, daysSince(fact)),
    }));
    const drawn = [];
    for (let n = 0; n < count; n += 1) {
      let remaining = randomBelow(generator, candidates.reduce((sum, candidate) => sum + candidate.weight, 0));
      let index = candidates.length - 1;
      for (let i = 0; i < candidates.length; i += 1) {
        if (remaining < candidates[i].weight) { index = i; break; }
        remaining -= candidates[i].weight;
      }
      const [{ fact }] = candidates.splice(index, 1);
      drawn.push(problem(fact, randomBool(generator)));
    }
    return new ProblemQueue(drawn);
  }

  get count() { return this.problems.length; }
  get isEmpty() { return this.problems.length === 0; }

  /** Takes the next problem out, or gives null. */
  next() { return this.problems.shift() ?? null; }

  /** Puts a problem nobody has seen back at the front. */
  pushFront(item) { this.problems.unshift(item); }

  /**
   * Puts a problem back after `reason`, "pause" or "miss": at a random place after the next problem, and not beside
   * the same fact when another place is free.
   */
  reinsertLater(item, reason, generator) {
    if (this.keepsOrder && reason === "miss") {
      this.problems.push(item);
      return this.problems.length - 1;
    }
    if (this.isEmpty || this.keepsOrder) {
      this.problems.unshift(item);
      return 0;
    }
    const free = range(1, this.count).filter((index) => this.#isFree(index, item.fact));
    const index = free.length === this.count || free.length === 0
      ? randomInt(generator, 1, this.count)
      : free[randomIndex(generator, free.length)];
    this.problems.splice(index, 0, item);
    return index;
  }

  #isFree(index, fact) {
    return this.problems[index - 1]?.fact !== fact && this.problems[index]?.fact !== fact;
  }
}

/** The same problems with no fact twice in a row, as 3 × 4 straight after 4 × 3. */
export function separatingPairs(original) {
  const problems = [...original];
  for (let index = 1; index < problems.length; index += 1) {
    const { fact } = problems[index];
    if (fact !== problems[index - 1].fact) continue;
    const later = problems.findIndex((other, i) => i > index && other.fact !== fact);
    if (later >= 0) {
      [problems[index], problems[later]] = [problems[later], problems[index]];
      continue;
    }
    // The pair stands last: the last one moves to an earlier place where it has no twin beside it.
    const earlier = problems.findIndex((other, i) => i < index - 1 && other.fact !== fact
      && (i === 0 || problems[i - 1].fact !== fact));
    if (earlier >= 0) problems.splice(earlier, 0, ...problems.splice(index, 1));
  }
  return problems;
}

/** left × right, in that order. */
function ordered(left, right) {
  return problem(multiplication(left, right), left > right);
}

/** What «Practice» asks: { kind: "firstFive" }, { kind: "table", table: 7 } or { kind: "smallTableMixed" }. */
export function practiceQueue(choice, histories, generator) {
  switch (choice.kind) {
    case "firstFive": {
      const factors = range(...TUNING.practiceFirstFactors);
      const all = factors.flatMap((left) => factors.map((right) => ordered(left, right)));
      return new ProblemQueue(separatingPairs(shuffled(all, generator)));
    }
    case "table": {
      const [first, last] = TUNING.practiceTables;
      if (!(choice.table >= first && choice.table <= last)) throw new Error(`No practice table ${choice.table}`);
      return new ProblemQueue(range(...TUNING.factors).map((n) => ordered(n, choice.table)), { keepsOrder: true });
    }
    case "smallTableMixed":
      return ProblemQueue.draw(factPool(TUNING.timesOneLevels[1] + 1), histories, { generator });
    default:
      throw new Error(`No practice ${choice.kind}`);
  }
}

/** Whether «Practice» stands at the bottom of Levels: while the next level has lives. */
export function offersPracticeOnLevels(nextLevel) {
  return levelExists(nextLevel) && TUNING.livesPerLevel[nextLevel - 1] > 0;
}
