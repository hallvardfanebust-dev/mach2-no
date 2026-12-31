// Every number the player sees goes through here, so decimal signs follow the language.

import { shownTenths } from "./result.js";

const LOCALES = { nb: "nb-NO", en: "en-US" };

/** The formatter for "nb" or "en". */
export function numberFormatter(language) {
  const make = (digits) => new Intl.NumberFormat(LOCALES[language] ?? LOCALES.en, {
    numberingSystem: "latn", minimumFractionDigits: digits, maximumFractionDigits: digits,
  });
  const whole = make(0), oneDecimal = make(1), twoDecimals = make(2);
  return {
    whole: (number) => whole.format(number),
    /** «1–10», with a dash that never breaks across lines. */
    range: (first, last) => `${whole.format(first)}\u2060–\u2060${whole.format(last)}`,
    /** A Mach number in hundredths: two decimals below 1 (0.38), otherwise one (1.0). */
    mach: (hundredths) => (hundredths < 100 ? twoDecimals : oneDecimal).format(hundredths / 100),
    /** Seconds with one decimal. */
    seconds: (ms) => oneDecimal.format(shownTenths(ms) / 10),
  };
}
