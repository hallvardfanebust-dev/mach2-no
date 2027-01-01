// Random numbers. The steps follow Swift's standard library exactly, so the same seed draws the same round here as in
// the iPhone app's engine. That is how the reference answers can check whole rounds.

const MASK_64 = (1n << 64n) - 1n;
const MASK_53 = (1n << 53n) - 1n;

/** SplitMix64: the same seed always gives the same numbers. For tests. */
export class SeededGenerator {
  #state;
  constructor(seed) { this.#state = BigInt(seed) & MASK_64; }
  next() {
    this.#state = (this.#state + 0x9e3779b97f4a7c15n) & MASK_64;
    let z = this.#state;
    z = ((z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n) & MASK_64;
    z = ((z ^ (z >> 27n)) * 0x94d049bb133111ebn) & MASK_64;
    return z ^ (z >> 31n);
  }
}

/** The browser's own random numbers. For the game. */
export class SystemGenerator {
  #number = new BigUint64Array(1);
  #bytes = new Uint8Array(this.#number.buffer);  // The same memory. Older browsers fill bytes only.
  next() {
    globalThis.crypto.getRandomValues(this.#bytes);
    return this.#number[0];
  }
}

/** A whole number from 0 up to, not including, count. Every number is equally likely. */
export function randomIndex(generator, count) {
  if (!(count > 0)) throw new Error("Nothing to choose from");
  const upper = BigInt(count);
  let product = generator.next() * upper;
  if ((product & MASK_64) < upper) {
    const threshold = ((MASK_64 + 1n) - upper) % upper;
    while ((product & MASK_64) < threshold) product = generator.next() * upper;
  }
  return Number(product >> 64n);
}

/** A whole number from first to last, both included. */
export function randomInt(generator, first, last) {
  return first + randomIndex(generator, last - first + 1);
}

/** A number from 0 up to, not including, upper. */
export function randomBelow(generator, upper) {
  for (;;) {
    const value = upper * (Number(generator.next() & MASK_53) * (Number.EPSILON / 2));
    if (value !== upper) return value;
  }
}

export function randomBool(generator) {
  return ((generator.next() >> 17n) & 1n) === 0n;
}

/** A shuffled copy. */
export function shuffled(items, generator) {
  const result = [...items];
  for (let index = 0, left = result.length; left > 1; index += 1, left -= 1) {
    const other = index + randomIndex(generator, left);
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}
