// The screen after a round: the Celebration, the Summary, or the end of «Play without timer».

import { TUNING, factorRanges } from "../engine/tuning.js";
import { problem } from "../engine/facts.js";
import { showsHintOnSummary } from "../engine/hints.js";
import { drawing, h, mainButton, reducesMotion, secondaryButton } from "./dom.js";
import { warningIcon } from "./icons.js";
import { hintLine, missMark } from "./marks.js";
import {
  BOOM_POINT, NEW_RECORD_TIME, NEW_RECORD_TIME_ON_SUMMARY, PATH_DEGREES, PLANE_ROTATION, PLANE_SCALE, SETTLED_AFTER, STRIPES,
  TROPHY_TIME_AFTER_PRACTICE, badgeEntrance, celebrationMotion, clamp, sounds, summaryMotion, trophyTimeOnCelebration, trophyTimeOnSummary,
} from "./motion.js";
import { gameBackground, gem, textOnSky } from "./palette.js";
import { PLANE_BOUNDS, planeMarkup, starDrawing } from "./plane.js";
import { setFill } from "./round.js";
import { playSound, stopSounds } from "./sound.js";
import { levelName, numbers, secondsText, t } from "./text.js";
import { newTrophiesBadge } from "./trophy.js";

/** On a wider screen the plane would start and end inside it, so it fades there. */
const WIDEST_WITHOUT_FADE = 414, EDGE_FADE = 0.12;
/** A sound later than this is left out: it would no longer fit what is seen. */
const LATEST_SOUND = 0.25;
const STAR_PLACES = [-1, 0, 1];
const STRIPE_START = -22, CONE = { nose: 34, back: 60, half: 44, curve: 22 };

const place = (element, { scale, opacity }) => {
  element.style.opacity = opacity;
  element.style.setProperty("--scale", scale);
};

/** «Now you know the 10×10 Times Table!» Norwegian leaves the numbers out. */
const tableKnown = () => t("celebration.mach1.small", ...factorRanges(TUNING.mach1Level).flat().map(numbers.whole));

/** The plane, its speed lines, the cone and the rings. Drawn with the flight path along the x axis, then turned. */
function flyby(motion, plane, isWide) {
  const stripes = STRIPES.map(([across, colour, strength, length], index) => `
    <linearGradient id="stripe-${index}" x1="1" x2="0"><stop stop-color="${colour}" stop-opacity="${strength}"/><stop offset="1" stop-color="${colour}" stop-opacity="0"/></linearGradient>
    <rect x="${-length}" y="${across - 1.5}" width="${length}" height="3" rx="1.5" fill="url(#stripe-${index})"/>`).join("");
  const picture = drawing("0 0 1 1", `<g class="rings" transform="translate(${BOOM_POINT.x} ${BOOM_POINT.y}) rotate(-14)"></g>
    <g class="flight"><g transform="rotate(${PATH_DEGREES})"><g class="stripes">${stripes}</g>
      <linearGradient id="cone" gradientUnits="userSpaceOnUse" x1="${CONE.nose}" x2="${-CONE.back}"><stop stop-color="#FFF" stop-opacity=".1"/>
        <stop offset=".75" stop-color="#FFF" stop-opacity=".6"/><stop offset="1" stop-color="#FFF" stop-opacity=".3"/></linearGradient>
      <g class="cone"><path fill="url(#cone)"/><path fill="none" stroke="#FFF" stroke-opacity=".85" stroke-width="2" stroke-linecap="round"/></g></g>
      <g transform="rotate(${PLANE_ROTATION}) scale(${PLANE_SCALE}) translate(${-PLANE_BOUNDS.x - PLANE_BOUNDS.width / 2} ${-PLANE_BOUNDS.y - PLANE_BOUNDS.height / 2})">${planeMarkup(plane)}</g></g>`, "flyby");
  const find = (name) => picture.querySelector(name);
  const rings = find(".rings"), flight = find(".flight"), stripeGroup = find(".stripes"), cone = find(".cone");
  rings.innerHTML = motion.rings(0).map(({ colour }) => `<g fill="none" stroke="${colour}">
    <ellipse class="halo" stroke-width="6" stroke-opacity=".6"/><ellipse stroke-width="3"/></g>`).join("");

  picture.update = (time) => {
    motion.rings(time).forEach(({ radiusX, radiusY, opacity }, index) => {
      rings.children[index].setAttribute("opacity", opacity);
      for (const ellipse of rings.children[index].children) {
        ellipse.setAttribute("rx", radiusX);
        ellipse.setAttribute("ry", radiusY);
      }
    });
    const now = motion.plane(time);
    flight.style.display = now ? "" : "none";
    if (!now) return;
    flight.setAttribute("transform", `translate(${now.x} ${now.y})`);
    flight.setAttribute("opacity", isWide ? clamp(time / EDGE_FADE) * clamp((motion.planeSeconds - time) / EDGE_FADE) : 1);
    stripeGroup.setAttribute("transform", `translate(${STRIPE_START} 0) scale(${now.stripeLength} 1)`);
    cone.setAttribute("opacity", now.cone?.opacity ?? 0);
    if (now.cone) {
      const { scale } = now.cone, back = -CONE.back * scale, half = CONE.half * scale;
      const edge = `${back} ${half}Q${back - CONE.curve * scale} 0 ${back} ${-half}`;
      cone.children[0].setAttribute("d", `M${CONE.nose} 0L${edge}Z`);
      cone.children[1].setAttribute("d", `M${edge}`);
    }
  };
  return picture;
}

/** Three stars in an arc. Those not earned are faint and stand still. */
function starRow(report, motion, plane, isWide) {
  const { glow } = gem(report.level), layer = flyby(motion, plane, isWide);
  const stars = STAR_PLACES.map((side, index) => {
    const star = starDrawing(index < report.stars ? { glow } : { ray: textOnSky(report.level) });
    star.classList.add(side === 0 ? "middle-star" : "side-star");
    star.style.left = `calc(50% + ${side * 98}px)`;
    return star;
  });
  const element = h("div", { class: "stars", role: "img",
    "aria-label": t("Stars: %@ of %@", numbers.whole(report.stars), numbers.whole(TUNING.maxStars)) }, layer, ...stars);
  const update = (time) => {
    layer.update(time);
    stars.forEach((star, index) => place(star, index < report.stars ? motion.star(index, time) : { scale: 1, opacity: 0.35 }));
  };
  return { element, update };
}

/** The right answers on the round's scale, with a mark for the record from before. */
function recordBar(report) {
  const { correctCount, previousBestCorrectCount: record, isNewBestCorrectCount: isNew } = report;
  const at = (count) => `calc(1.5px + (100% - 3px) * ${count / TUNING.problemsPerRound})`;
  const fill = h("div", { class: "bar-fill" });
  const glint = isNew ? starDrawing({ glow: gem(report.level).glow }) : null;
  if (glint) glint.style.left = at(correctCount);
  const tick = record === null ? null : h("div", { class: "record-tick" });
  if (tick) tick.style.left = at(record);
  const label = record === null ? null : h("div", { class: "record-label" }, t(isNew ? "Previous record %@" : "Record %@", numbers.whole(record)));
  const element = h("div", { class: "record" }, h("div", { class: "record-bar", "aria-hidden": "true" }, h("div", { class: "bar" }, fill), tick, glint), label);
  return {
    element, fill, glint,
    /** The label stands under its mark, but never outside the bar. */
    layout() {
      if (!label) return;
      const width = element.clientWidth, half = label.offsetWidth / 2;
      label.style.marginLeft = `${Math.min(Math.max(width * record / TUNING.problemsPerRound, half), width - half) - half}px`;
    },
  };
}

function countText(count, problems) {
  const shown = h("span", { class: "count" }), total = numbers.whole(problems);
  const element = h("div", { class: "count-row", role: "img", "aria-label": t("%@ of %@", numbers.whole(count), total) }, shown, h("span", {}, "/"), h("span", {}, total));
  return { element, show: (value) => { shown.textContent = numbers.whole(value); } };
}

function missedFact(fact) {
  const line = fact && hintLine(fact);
  if (!line) return null;
  const { left, right, answer } = problem(fact, false);
  return h("div", { class: "missed-fact" }, h("div", { class: "missed-problem" }, `${numbers.whole(left)} × ${numbers.whole(right)} = ${numbers.whole(answer)}`), line);
}

/**
 * `saved` resolves to the new trophies, or rejects when the round could not be saved. The buttons wait for it.
 * `onPlay` gets the number of the level. `practice` is true after «Practice» from Levels, which has no level.
 */
export function endScreen({ report, saved, plane, practice = false, total = TUNING.problemsPerRound, onPlay, onLevels }) {
  const calm = reducesMotion(), { screen, level } = report;
  const isCelebration = screen === "celebration", isSummary = screen === "summary";
  const isRecord = report.isNewBestAverage || report.isNewBestCorrectCount;
  const updates = [];
  const top = [], middle = [], buttons = [];

  let isLeaving = false;
  const whenSaved = (action) => async () => {
    if (isLeaving) return;
    isLeaving = true;
    await saved.catch(() => {});
    action();
  };
  const again = whenSaved(() => onPlay(level)), all = whenSaved(onLevels);

  const addBadge = (badge, start) => {
    middleGroup.append(badge);
    updates.push((time) => place(badge, badgeEntrance(start, time, calm)));
  };

  const heading = (className, words) => h("h1", { class: className, tabindex: "-1" }, words);
  let bar = null;
  if (isCelebration) {
    const isMach1 = level === TUNING.mach1Level;
    top.push(h("div", { class: "end-level" }, isMach1
      ? t("Mach %@ · Level %@", numbers.whole(TUNING.machHundredths[level - 1] / 100), numbers.whole(level)) : levelName(level)));
    top.push(heading("large", isMach1 ? tableKnown() : t("Passed!")));
    const motion = celebrationMotion(level, calm);
    const row = starRow(report, motion, plane, innerWidth > WIDEST_WITHOUT_FADE);
    const average = h("div", { class: "average" }, h("div", {}, t("Average")), h("strong", {}, secondsText(report.averageMs)));
    middle.push(row.element, average);
    updates.push(row.update, (time) => { average.style.opacity = motion.averageOpacity(time); });
    if (report.nextLevel !== null) {
      buttons.push(mainButton(t("Next level"), whenSaved(() => onPlay(report.nextLevel))),
        h("div", { class: "button-pair" }, secondaryButton(t("Play again"), again), secondaryButton(t("All levels"), all)));
    } else buttons.push(mainButton(t("All levels"), all), secondaryButton(t("Play again"), again));
  } else {
    if (practice) top.push(heading("large", t("Practice over")));
    else top.push(h("div", { class: "end-level" }, levelName(level)), heading(isSummary ? "" : "large", t("The round is over")));
    if (isSummary && ["wrongAnswer", "timeOut"].includes(report.failureReason)) top.push(missMark(report.failureReason));
    if (!practice && (!isSummary || showsHintOnSummary(level))) top.push(missedFact(report.missedFact));
    const count = countText(report.correctCount, total);
    middle.push(count.element);
    if (isSummary) {
      const motion = summaryMotion(calm);
      bar = recordBar(report);
      middle.push(bar.element);
      updates.push((time) => {
        count.show(Math.round(report.correctCount * motion.fill(time)));
        setFill(bar.fill, report.correctCount / TUNING.problemsPerRound * motion.fill(time));
        count.element.style.opacity = bar.element.style.opacity = motion.groupOpacity(time);
        if (bar.glint) place(bar.glint, motion.glint(time));
      });
    } else count.show(report.correctCount);
    buttons.push(mainButton(t(isSummary ? "Try again" : practice ? "Practice again" : "Play again"), again), secondaryButton(t("All levels"), all));
  }

  const middleGroup = h("div", { class: "end-middle" }, ...middle);
  if (isRecord) addBadge(h("div", { class: "record-badge" }, t("New record")), isCelebration ? NEW_RECORD_TIME : NEW_RECORD_TIME_ON_SUMMARY);
  const trailer = h("div", { class: "end-trailer", role: "status" });
  const content = h("div", { class: "end-content" }, h("div", { class: "end-top" }, ...top.filter(Boolean)),
    h("div", { class: "end-centre" }, middleGroup, trailer));
  const element = h("div", { class: "screen end" }, h("main", { class: "end-scroller" }, content), h("footer", { class: "end-buttons" }, ...buttons));
  const [topColour, bottomColour] = gameBackground(level);
  element.style.background = `linear-gradient(${topColour}, ${bottomColour})`;
  element.style.setProperty("--ink", textOnSky(level));

  // MARK: Movement and sound

  let start = null, frame = null, isStopped = false;
  const timers = [];
  const seconds = () => (performance.now() - start) / 1000;

  function drawFrame() {
    const time = seconds();
    for (const update of updates) update(Math.min(time, SETTLED_AFTER));
    if (time < SETTLED_AFTER) frame = requestAnimationFrame(drawFrame);
  }

  function play(list) {
    for (const { time, sound } of list) {
      const wait = time - seconds();
      if (wait > -LATEST_SOUND) timers.push(setTimeout(() => {
        if (seconds() - time < LATEST_SOUND) playSound(sound);
      }, Math.max(0, wait * 1000)));
    }
  }

  const cues = (hasNewRecord, hasTrophies) => sounds({ screen, level, stars: report.stars ?? 0, hasNewRecord, hasTrophies, calm });
  /** The record and the trophies wait for the save: a trophy silences the record. */
  const playBadges = (hasTrophies) => play(cues(isRecord, hasTrophies).filter(({ sound }) => sound.startsWith("new-")));

  return {
    element, colour: topColour,
    layout: () => bar?.layout(),
    onEnter: () => element.querySelector(".main-button").click(),
    onBack: all,
    start() {
      start = performance.now();
      element.querySelector("h1").focus({ preventScroll: true });
      play(cues(false, false));
      drawFrame();
      saved.then((trophies) => {
        if (isStopped) return;
        if (trophies.length > 0) {
          const time = isCelebration ? trophyTimeOnCelebration(isRecord) : isSummary ? trophyTimeOnSummary(isRecord) : TROPHY_TIME_AFTER_PRACTICE;
          addBadge(newTrophiesBadge(trophies), Math.max(time, seconds()));
          if (isRecord) element.classList.add("compact");
          cancelAnimationFrame(frame);
          drawFrame();
        }
        playBadges(trophies.length > 0);
      }, () => {
        if (isStopped) return;
        trailer.append(h("div", { class: "notice" }, warningIcon(), t("Your progress from this round was not saved")));
        playBadges(false);
      });
    },
    stop() {
      isStopped = true;
      cancelAnimationFrame(frame);
      timers.forEach(clearTimeout);
      stopSounds();
    },
  };
}
