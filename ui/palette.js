// The colours that depend on the level, from Palette.swift and Swatch.swift. The fixed colours are in style.css.

const SKIES = ["#9BE3FF", "#6FCFFF", "#45B6FF", "#3A92FF", "#4762F4", "#7054FB", "#9A44E7", "#C22BB3", "#FF5A95", "#3A1690"];
/** Over the last level, one step up at a time, before the night. */
export const SKY_ABOVE = ["#26107A", "#170A55", "#0B0630"];
export const NIGHT_SKY = "#05031A";
/** The arc itself and the light around it. */
const GEMS = [["#7B2CF5", "#C9A8FF"], ["#1F3BD6", "#9DB0FF"], ["#7A0A3E", "#FF8FB8"], ["#2A0A6E", "#A99BFF"], ["#7DFFE3", "#7DFFE3"],
  ["#FFC6E6", "#FFC6E6"], ["#4DFFA6", "#4DFFA6"], ["#FFFFFF", "#FFFFFF"], ["#F4F0FF", "#FFFFFF"], ["#B8F0FF", "#B8F0FF"]];
const LAST_LEVEL_WITH_DARK_TEXT = 4;

export const sky = (level) => SKIES[level - 1];
export function gem(level) {
  const [core, glow] = GEMS[level - 1];
  return { core, glow };
}

/** The game background, top and bottom. */
export function gameBackground(level) {
  return { 1: [SKIES[0], "#7AD3FF"], 7: [SKIES[6], "#7C2EBE"], 9: ["#D22C70", "#B8225F"] }[level] ?? [sky(level), sky(level)];
}

export const textOnSky = (level) => (level <= LAST_LEVEL_WITH_DARK_TEXT ? "#0F1A4A" : "#FFFFFF");

const channels = (colour) => [1, 3, 5].map((at) => parseInt(colour.slice(at, at + 2), 16));
/** `amount` 0 keeps `from`, 1 gives `to`. As «r g b», for use in rgb(). */
export function mixed(from, to, amount) {
  const a = channels(from), b = channels(to);
  return a.map((value, i) => Math.round(value + (b[i] - value) * amount)).join(" ");
}
