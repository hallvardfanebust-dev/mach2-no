// The words and numbers on the screen, in Norwegian or English. The texts themselves are in web/text.

import { numberFormatter } from "../engine/numbers.js";
import { hint } from "../engine/hints.js";
import { TUNING } from "../engine/tuning.js";

let texts = {};
let plurals = null;
/** The number formatter for the language in use. */
export let numbers = numberFormatter("en");

/** Norwegian when the browser prefers it, also Nynorsk, otherwise English. */
export function languageFor(preferred) {
  return /^(nb|nn|no)\b/i.test(preferred ?? "") ? "nb" : "en";
}

export function useTexts(language, loaded) {
  texts = loaded;
  numbers = numberFormatter(language);
  plurals = new Intl.PluralRules(language);
}

function fill(text, args) {
  return text.replace(/\{(\d)\}/g, (_, index) => {
    if (args[index - 1] === undefined) throw new Error(`«${text}» needs number ${index}`);
    return args[index - 1];
  });
}

/** A text with its numbers, which must already be formatted. */
export function t(key, ...args) {
  if (typeof texts[key] !== "string") throw new Error(`No text «${key}»`);
  return fill(texts[key], args);
}

/** A text that depends on a whole number. */
export function counted(key, count) {
  const forms = texts[key];
  if (forms === undefined) throw new Error(`No text «${key}»`);
  return fill(typeof forms === "string" ? forms : forms[plurals.select(count)] ?? forms.other, [numbers.whole(count)]);
}

export const levelName = (number) => t("Level %@", numbers.whole(number));
export const secondsText = (ms) => t("%@ s", numbers.seconds(ms));

/** The hint for a fact in words, or null. */
export function hintText(fact) {
  const found = hint(fact);
  if (!found) return null;
  const n = numbers.whole(found.other), parts = found.parts.map(numbers.whole);
  const first = { nine: TUNING.hintNineBase, six: found.parts[0] / found.other }[found.kind];
  return t(`hint.${found.kind}`, ...(first === undefined ? [] : [numbers.whole(first), n, n]), ...parts);
}
