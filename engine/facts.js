// A fact is a multiplication, where 3 × 7 and 7 × 3 are the same fact.
// There is only ever one object for each fact, so facts can be compared with ===.

import { factorRanges, range } from "./tuning.js";

const known = new Map();

export function multiplication(a, b) {
  const smaller = Math.min(a, b), larger = Math.max(a, b), key = `${smaller}x${larger}`;
  let found = known.get(key);
  if (!found) {
    found = Object.freeze({ key, smaller, larger, product: smaller * larger });
    known.set(key, found);
  }
  return found;
}

function wholeNumber(text) {
  if (!/^[+-]?[0-9]+$/.test(text)) return null;
  const number = Number(text) + 0;
  return Number.isSafeInteger(number) ? number : null;
}

/** The fact with a storage key, "7x8", or null when the text is not one. */
export function factFromKey(key) {
  if (typeof key !== "string") return null;
  const parts = key.split("x").filter((part) => part !== "").map(wholeNumber);
  return parts.length !== 2 || parts.includes(null) ? null : multiplication(...parts);
}

/** The order facts are drawn from: by the smaller number, then by the larger. */
export function compareFacts(a, b) {
  return (a.smaller - b.smaller) || (a.larger - b.larger);
}

/** A fact with the order its numbers are shown in. */
export function problem(fact, largerFirst) {
  const [left, right] = largerFirst ? [fact.larger, fact.smaller] : [fact.smaller, fact.larger];
  return Object.freeze({ fact, left, right, answer: fact.product });
}

const pools = new Map();

/** The facts that can come up on a level, sorted. */
export function factPool(level) {
  const [first, second] = factorRanges(level);
  const id = `${first}/${second}`;
  let pool = pools.get(id);
  if (!pool) {
    const facts = new Set(range(...first).flatMap((a) => range(...second).map((b) => multiplication(a, b))));
    pool = Object.freeze([...facts].sort(compareFacts));
    pools.set(id, pool);
  }
  return pool;
}
