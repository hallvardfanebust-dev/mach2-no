// The player's name and plane. The web version has one player.

import { TUNING } from "./tuning.js";

export const PLANES = Object.freeze(["glow", "magenta", "sunset", "lime"]);

/** The saved plane, or the one from the app icon when the saved value is not one. */
export function planeFromStored(stored) {
  return PLANES.includes(stored) ? stored : PLANES[0];
}

const characters = new Intl.Segmenter(undefined, { granularity: "grapheme" });

/** The name without spaces at either end, or null when it is empty or too long. An emoji counts as one character. */
export function validatedName(name) {
  const trimmed = name.replace(/^[\s\u0085]+|[\s\u0085]+$/gu, "");
  const length = [...characters.segment(trimmed)].length;
  const [shortest, longest] = TUNING.profileNameLength;
  return length >= shortest && length <= longest ? trimmed : null;
}
