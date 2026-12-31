// The trophies, drawn as on iPhone, won and not yet won, and the badge after a round.

import { TUNING } from "../engine/tuning.js";
import { drawing, h } from "./dom.js";
import { FLAME } from "./icons.js";
import { gem } from "./palette.js";
import { planeMarkup } from "./plane.js";
import { counted, numbers, t } from "./text.js";

const CIRCLE = `<circle cx="50" cy="50" r="46"/>`;
const SQUARE = `<rect x="6" y="6" width="88" height="88" rx="24"/>`;
const STAR = `<polygon points="50,3 60.4,11.4 73.5,9.3 78.3,21.7 90.7,26.5 88.6,39.6 97,50 88.6,60.4 90.7,73.5 78.3,78.3 73.5,90.7 60.4,88.6 50,97 39.6,88.6 26.5,90.7 21.7,78.3 9.3,73.5 11.4,60.4 3,50 11.4,39.6 9.3,26.5 21.7,21.7 26.5,9.3 39.6,11.4"/>`;
const DROP = `<path d="M50 3C60 20 91 38 91 60C91 84 72 97 50 97C28 97 9 84 9 60C9 38 40 20 50 3Z"/>`;

const number = (value, size, baseline) =>
  `<text x="50" y="${baseline}" text-anchor="middle" font-size="${size}" font-weight="900" fill="#FFF">${numbers.whole(value)}</text>`;

const plane = (y) => `<g transform="translate(50 ${y}) scale(.78) translate(-53.5 -59.5)">${planeMarkup("glow")}</g>`;

function ringedPlane() {
  const ring = `<ellipse cx="40" cy="52" rx="13" ry="26" transform="rotate(-28 50 50)" fill="none" stroke="#22D3FF" stroke-width="3.8" class="ring-glow"/>`;
  // The ring once more in front of the plane, where the wing tips pass through it.
  return `<clipPath id="trophy-ring-front"><polygon points="19.9,61.5 81.7,28.6 94.3,52.5 32.5,85.3"/></clipPath>
    <g transform="translate(50 45) scale(.78) translate(-46.5 -60)">${ring}${planeMarkup("glow")}<g clip-path="url(#trophy-ring-front)">${ring}</g></g>
    <rect x="47" y="78" width="6" height="6" rx="1.6" fill="#FFF"/>`;
}

function starCrown(core) {
  const rays = "50,0 52.4,47.6 100,50 52.4,52.4 50,100 47.6,52.4 0,50 47.6,47.6";
  return [[14, 43, 0.3], [56, 43, 0.3], [29, 19, 0.42]].map(([x, y, scale]) => `<g transform="translate(${x} ${y}) scale(${scale})" fill="#FFF">
    <polygon points="${rays}"/><polygon points="${rays}" transform="translate(50 50) rotate(45) scale(.5) translate(-50 -50)" opacity=".8"/>
    <circle cx="50" cy="50" r="9" fill="${core}"/></g>`).join("");
}

const run = () => [31, 50, 69].map((x) => `<circle cx="${x}" cy="33" r="7" fill="#22D3FF"/>
  <path d="M${x - 3.1} 33L${x - 0.9} 35.4L${x + 3.3} 30.5" fill="none" stroke="#120A36" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`).join("")
  + number(TUNING.correctRunTrophyTarget, 28, 70);

const grid = (core) => [30.5, 44.5, 58.5].flatMap((x) => [30.5, 44.5, 58.5].map((y) =>
  `<rect x="${x}" y="${y}" width="11" height="11" rx="3" fill="${core}"/>`)).join("");

const days = (id) => `<path d="${FLAME}" fill="#FF3D9A" transform="translate(50 36) scale(2) translate(-12 -10)"/>${number(TUNING.dailyStreakTrophyDays[id], 22, 76)}`;

/** The outer shape, the colours of the ring, the drawing inside, and the name. */
const LOOKS = {
  first_level: [CIRCLE, gem(1), () => plane(50), () => t("First level")],
  small_mach1: [CIRCLE, gem(10), ringedPlane, () => t("Sound barrier")],
  stars_free: [STAR, gem(10), starCrown, () => t("Stars to the sound barrier")],
  streak_answers_100: [SQUARE, gem(5), run, () => t("%@ in a row", numbers.whole(TUNING.correctRunTrophyTarget))],
  all_green_small: [SQUARE, gem(7), grid, () => t("Everything mastered")],
  daily_7: [DROP, gem(6), () => days("daily_7"), () => counted("%lld days", TUNING.dailyStreakTrophyDays.daily_7)],
  daily_30: [DROP, { core: "#FFB8F0", glow: "#FFB8F0" }, () => days("daily_30"), () => counted("%lld days", TUNING.dailyStreakTrophyDays.daily_30)],
  daily_60: [DROP, { core: "#FFFFFF", glow: "#FFFFFF" }, () => days("daily_60"), () => counted("%lld days", TUNING.dailyStreakTrophyDays.daily_60)],
};

export const trophyName = (id) => LOOKS[id][3]();

const surface = (shape, fill) => `<g fill="${fill}" stroke="#C4BAFF" stroke-width="2.1" stroke-linejoin="round">${shape}</g>`;
const PADLOCK = `<g transform="translate(87 87)"><circle r="14" fill="#120A36" stroke="#C4BAFF" stroke-width="2.1"/>
  <g transform="scale(1.25)"><rect x="-5" y="-1" width="10" height="8" rx="2" fill="#FFF"/>
    <path d="M-2.8 -1V-3.2A2.8 2.8 0 0 1 2.8 -3.2V-1" fill="none" stroke="#FFF" stroke-width="1.8"/></g></g>`;

/** Earned: the surface, the ring in its colours and the motif. Locked: the edge, the motif faded and a padlock. */
export function trophyDrawing(id, isEarned = true) {
  const [shape, { core, glow }, motif] = LOOKS[id];
  if (isEarned) {
    const picture = drawing("0 0 100 100", `${surface(shape, "#120A36")}
      <g class="gem" fill="none" stroke="${core}" stroke-width="4" stroke-linejoin="round" transform="translate(50 50) scale(.86) translate(-50 -50)">${shape}</g>${motif(core)}`, "trophy");
    // Set from the script: the page allows no style written into the markup.
    picture.querySelector(".gem").style.filter = `drop-shadow(0 0 2.5px ${glow}) drop-shadow(0 0 1px ${glow})`;
    return picture;
  }
  // The motif is its own drawing, so that the whole of it loses its colour, also in Safari.
  const layer = (markup, className) => drawing("0 0 100 100", markup, className);
  return h("div", { class: "trophy locked", "aria-hidden": "true" },
    layer(motif(core), "locked-motif"), layer(`${surface(shape, "none")}${PADLOCK}`, "locked-edge"));
}

/** «New trophy» and its name, or how many when there are more. */
export function newTrophiesBadge(ids) {
  const isOne = ids.length === 1;
  return h("div", { class: "trophy-badge" }, ...ids.map((id) => trophyDrawing(id)),
    h("div", {},
      h("div", { class: "trophy-badge-label" }, t(isOne ? "New trophy" : "New trophies")),
      h("div", { class: "trophy-badge-name" }, isOne ? trophyName(ids[0]) : counted("%lld new", ids.length))));
}
