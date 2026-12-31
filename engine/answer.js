// Compares typed digits with the right answer. Right as soon as the digits match; wrong only when as many digits as the
// answer has are typed.

/** 0–9 for one of the characters "0" to "9", or null. */
export function digitValue(character) {
  return typeof character === "string" && /^[0-9]$/.test(character) ? Number(character) : null;
}

/** "pending", "correct" or "wrong". */
export function judge(typed, answer) {
  const expected = String(answer);
  if (typed.length < expected.length) return "pending";
  return typed.join("") === expected ? "correct" : "wrong";
}
