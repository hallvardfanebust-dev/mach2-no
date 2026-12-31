// Levels: the path on the sky, the days in a row at the top, and «Next level» at the bottom.

import { TUNING, range } from "../engine/tuning.js";
import { dailyStreak, localDay } from "../engine/days.js";
import { LEVEL_NUMBERS, nextLevel, pathStates } from "../engine/levels.js";
import { offersPracticeOnLevels } from "../engine/queue.js";
import { button, drawing, h, roundButton } from "./dom.js";
import { flameIcon, mapIcon, settingsIcon, trophyIcon, warningIcon } from "./icons.js";
import { NIGHT_SKY, SKY_ABOVE, gem, mixed, sky } from "./palette.js";
import { PLANE_FOLD, planeDrawing } from "./plane.js";
import { counted, levelName, numbers, t } from "./text.js";

/** The path ends at the sound barrier. */
const LAST_LEVEL = TUNING.levelCount;

// Places and sizes, as on iPhone, in pixels on a drawing 390 wide.
const WIDTH = 390, NARROWEST_FULL_SIZE = 375;
const SPACING = 76, BOTTOM = 130, TOP = 170, WAVE = 95, WAVE_STEP = 0.62;
const HEIGHT = BOTTOM + (LAST_LEVEL - 1) * SPACING + TOP;
const RING_RADIUS = 27, CURRENT_RING_RADIUS = 34;
const PLANE_DISTANCE = 52, PLANE_LIFT = 6;
const FADE_STEP = 8;

export const levelCentre = (level) =>
  ({ x: WIDTH / 2 + WAVE * Math.sin(WAVE_STEP * (level - 1)), y: HEIGHT - BOTTOM - SPACING * (level - 1) });
const onPath = (level) => levelCentre(Math.min(Math.max(level, 1), LAST_LEVEL));

/** A smooth curve through every level: each one's direction points from the level before to the level after. */
function pathCurve() {
  const parts = LEVEL_NUMBERS.slice(0, -1).map((level) => {
    const [before, start, end, after] = [-1, 0, 1, 2].map((step) => onPath(level + step));
    return `C${start.x + (end.x - before.x) / 6} ${start.y + (end.y - before.y) / 6} ${end.x - (after.x - start.x) / 6} ${end.y - (after.y - start.y) / 6} ${end.x} ${end.y}`;
  });
  const { x, y } = levelCentre(1);
  return `M${x} ${y}${parts.join("")}`;
}

const degreesUp = (tail, nose) => Math.atan2(tail.y - nose.y, nose.x - tail.x) * 180 / Math.PI;

/** The plane stands beside the level, on the side away from the middle, and points along the path. */
function planeBeside(level, plane) {
  const from = onPath(level - 1), to = onPath(level + 1), centre = levelCentre(level);
  const isMirrored = to.x < from.x;
  const climb = degreesUp({ x: 0, y: from.y }, { x: Math.abs(to.x - from.x), y: to.y });
  const picture = planeDrawing(plane, "path-plane");
  picture.style.left = `${centre.x + (centre.x >= WIDTH / 2 ? 1 : -1) * PLANE_DISTANCE}px`;
  picture.style.top = `${centre.y - PLANE_LIFT}px`;
  picture.style.transform = `translate(-50%, -50%) scaleX(${isMirrored ? -1 : 1}) rotate(${degreesUp(PLANE_FOLD.tail, PLANE_FOLD.nose) - climb}deg)`;
  return picture;
}

/** Three arcs around a passed level, one for each star. */
function starRing(level, stars, radius) {
  const { core, glow } = gem(level), around = 2 * Math.PI * radius, arc = around * 40 / (2 * Math.PI * RING_RADIUS);
  const size = radius + 5, centre = levelCentre(level);
  const arcs = range(0, TUNING.maxStars - 1).map((index) => {
    const isEarned = index < stars;
    return `<circle r="${radius}" fill="none" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="${arc} ${around - arc}"
      transform="rotate(${-78 + 120 * index})" stroke="${isEarned ? core : "rgb(255 255 255 / .22)"}"/>`;
  });
  const ring = drawing(`${-size} ${-size} ${2 * size} ${2 * size}`, arcs.join(""), "star-ring");
  // The glow is set from the script: the page allows no style written into the markup.
  for (const arc of [...ring.children].slice(0, stars)) arc.style.filter = `drop-shadow(0 0 3px ${glow}) drop-shadow(0 0 7px ${glow})`;
  Object.assign(ring.style, { left: `${centre.x}px`, top: `${centre.y}px`, width: `${2 * size}px` });
  return ring;
}

const machName = () => t("Mach %@ · Sound barrier", numbers.whole(TUNING.machHundredths[TUNING.mach1Level - 1] / 100));

function levelPath(states, plane, onSelect) {
  const items = [drawing(`0 0 ${WIDTH} ${HEIGHT}`,
    `<path d="${pathCurve()}" fill="none" stroke="#FFF" stroke-opacity=".3" stroke-width="6" stroke-linecap="round"/>`, "path-line")];
  for (const level of LEVEL_NUMBERS) {
    const { state, stars } = states[level - 1], centre = levelCentre(level);
    const isCurrent = state === "current";
    const value = isCurrent ? t("Next level") : state === "passed"
      ? t("Stars: %@ of %@", numbers.whole(stars), numbers.whole(TUNING.maxStars)) : t("Not open yet");
    const name = level === TUNING.mach1Level ? `${levelName(level)}, ${machName()}` : levelName(level);
    const node = button(`level ${state}`, numbers.whole(level), () => onSelect(level), { "aria-label": `${name}, ${value}` });
    node.style.left = `${centre.x}px`;
    node.style.top = `${centre.y}px`;
    const ring = stars === null ? null : starRing(level, stars, isCurrent ? CURRENT_RING_RADIUS : RING_RADIUS);
    // On the current level the arcs lie over its glow.
    items.push(...[ring, node].filter(Boolean));
    if (isCurrent && ring) items.push(ring);
    if (isCurrent) items.push(planeBeside(level, plane));
  }
  const mark = h("div", { class: "mach-mark", "aria-hidden": "true" }, machName()), centre = levelCentre(TUNING.mach1Level);
  mark.style.left = `${centre.x + 29 + 12}px`;
  mark.style.top = `${centre.y}px`;
  return h("div", { class: "path" }, ...items, mark);
}

export function levelsScreen({ summary, isSaving, player, onSelect, onPlayer, onPractice, onMap, onTrophies, onSettings }) {
  const { name, plane } = player;
  const states = pathStates(summary);
  const current = nextLevel(summary);
  const streak = dailyStreak(summary.activeDays, localDay(Date.now()));

  const header = h("header", { class: "levels-header" },
    h("div", { class: "levels-row" },
      roundButton(mapIcon(), t("Mastery map"), onMap),
      roundButton(trophyIcon(), t("Trophies"), onTrophies),
      roundButton(settingsIcon(), t("Settings"), onSettings)),
    h("div", { class: "levels-row" },
      h("button", { type: "button", class: "player-button", click: onPlayer }, planeDrawing(plane, "button-plane"), h("span", {}, name)),
      h("div", { class: "streak", role: "img", "aria-label": counted("Daily streak: %lld days", streak) }, flameIcon(), numbers.whole(streak))),
    isSaving ? null : h("div", { class: "notice" }, warningIcon(), t("Progress is not saved")));

  const footer = h("footer", { class: "levels-footer" },
    offersPracticeOnLevels(current) ? button("practice-button", t("levels.practiceButton"), onPractice) : null,
    button("next-level-button", t("Next level"), () => onSelect(current), { "aria-label": `${t("Next level")}, ${levelName(current)}` }));

  const path = levelPath(states, plane, onSelect);
  const holder = h("div", { class: "path-holder" }, path);
  const content = h("div", { class: "levels-content" }, holder);
  const scroller = h("main", { class: "levels-scroller", scroll: updateFade }, content);
  const element = h("div", { class: "screen levels" }, scroller, header, footer);
  let scale = 1;

  /** Each level's own sky at its height, and the night above. */
  const skies = [...LEVEL_NUMBERS.map(sky), ...SKY_ABOVE];
  const stops = [[0, sky(1)], ...skies.map((colour, index) => [BOTTOM + SPACING * index, colour]),
    [BOTTOM + SPACING * (skies.length - 1) + TOP, NIGHT_SKY]];

  /** The fade under the top row has the colour of the sky where the row ends. */
  function updateFade() {
    const fromBottom = content.offsetHeight - footer.offsetHeight - scroller.scrollTop - header.offsetHeight;
    const height = Math.round(fromBottom / scale / FADE_STEP) * FADE_STEP;
    const above = stops.findIndex(([at]) => at >= height);
    let colour = mixed(NIGHT_SKY, NIGHT_SKY, 0);
    if (above === 0) colour = mixed(sky(1), sky(1), 0);
    else if (above > 0) {
      const [[lowerAt, lower], [upperAt, upper]] = [stops[above - 1], stops[above]];
      colour = mixed(lower, upper, (height - lowerAt) / (upperAt - lowerAt));
    }
    header.style.setProperty("--fade", colour);
  }

  function layout() {
    scale = Math.min(1, element.clientWidth / NARROWEST_FULL_SIZE);
    path.style.transform = `scale(${scale})`;
    Object.assign(holder.style, { width: `${WIDTH * scale}px`, height: `${HEIGHT * scale}px` });
    const top = header.offsetHeight, bottom = footer.offsetHeight;
    content.style.padding = `${top}px 0 ${bottom}px`;
    content.style.background = `linear-gradient(to top, ${stops.map(([at, colour]) => `${colour} ${bottom + at * scale}px`).join(", ")})`;
    const y = content.offsetHeight - bottom - (HEIGHT - levelCentre(current).y) * scale;
    scroller.scrollTop = y - (top + scroller.clientHeight - bottom) / 2;
    updateFade();
  }

  return { element, layout, colour: NIGHT_SKY, onEnter: () => onSelect(current) };
}
