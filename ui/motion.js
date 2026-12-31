// The movement and sound of the end screens and the progress, from EndScreenMotion.swift and CelebrationEffects.swift.
// Everything is worked out from the seconds since the screen opened. Places are in pixels from the middle star's centre.

import { TUNING } from "../engine/tuning.js";

export const clamp = (value) => Math.min(Math.max(value, 0), 1);
export const easeOut = (p) => 1 - (1 - clamp(p)) ** 3;
export function spring(p) {
  if (p <= 0) return 0;
  return p >= 1 ? 1 : 1 - Math.exp(-5.5 * p) * Math.cos(10.5 * p);
}

const CALM_FADE = 0.2;

// MARK: Celebration

const START = { x: -248, y: 122 }, END = { x: 242, y: -52 };
const FLYBY_SECONDS = 0.95;
const SPEED = (END.x - START.x) / FLYBY_SECONDS;
const SPEED_AFTER_BOOM = 1.6, STRIPE_AFTER_BOOM = 1.5;
/** When the plane passes the middle star. */
const BOOM_TIME = -START.x / SPEED;
export const PATH_DEGREES = Math.atan2(END.y - START.y, END.x - START.x) * 180 / Math.PI;
export const PLANE_SCALE = 1.1, PLANE_ROTATION = 16.6;
const pointAt = (x) => ({ x, y: START.y + (END.y - START.y) * (x - START.x) / (END.x - START.x) });
export const BOOM_POINT = pointAt(0);
/** Behind the plane: distance across the path, colour, strength and length. */
export const STRIPES = [[-8, "#8B5CFF", 0.7, 80], [0, "#FF3D9A", 1, 120], [8, "#22D3FF", 0.7, 95]];
const RINGS = [["#22D3FF", 150, 50, 0.40], ["#FF3D9A", 175, 58, 0.32]];
const RING_START = [30, 10], RING_SECONDS = 0.8, RING_STEP = 0.1, RING_PEAK = 0.9, RING_PEAK_AT = 0.12;
const CONE = { fadeIn: 0.45, full: 0.49, hold: 0.56, gone: 0.80, from: 0.8, to: 1.25 };
const STAR_SECONDS = 0.5;
export const NEW_RECORD_TIME = 1;
const TROPHY_AFTER_RECORD = 0.25;

/** The last level breaks the sound barrier. */
const hasBoom = (level) => level === TUNING.mach1Level;
const starTimes = (level) => (hasBoom(level) ? [0.29, 0.48, 0.60] : [0.29, 0.48, 0.67]);

export function celebrationMotion(level, calm) {
  const boom = hasBoom(level);
  const planeSeconds = boom ? BOOM_TIME + END.x / (SPEED * SPEED_AFTER_BOOM) : FLYBY_SECONDS;
  return {
    planeSeconds,
    /** The plane, or null when it is not on the screen. */
    plane(time) {
      if (calm || time < 0 || time > planeSeconds) return null;
      const isFaster = boom && time > BOOM_TIME;
      const x = isFaster ? SPEED * SPEED_AFTER_BOOM * (time - BOOM_TIME) : START.x + SPEED * time;
      let cone = null;
      if (boom && time >= CONE.fadeIn && time <= CONE.gone) {
        cone = {
          opacity: time < CONE.full ? (time - CONE.fadeIn) / (CONE.full - CONE.fadeIn)
            : time < CONE.hold ? 1 : 1 - (time - CONE.hold) / (CONE.gone - CONE.hold),
          scale: CONE.from + (CONE.to - CONE.from) * (time - CONE.fadeIn) / (CONE.gone - CONE.fadeIn),
        };
      }
      return { ...pointAt(x), stripeLength: isFaster ? STRIPE_AFTER_BOOM : 1, cone };
    },
    rings(time) {
      if (!boom) return [];
      return RINGS.map(([colour, restX, restY, rest], index) => {
        if (calm) return { colour, radiusX: restX, radiusY: restY, opacity: rest * clamp(time / CALM_FADE) };
        const p = (time - BOOM_TIME - index * RING_STEP) / RING_SECONDS;
        if (p < 0) return { colour, radiusX: 0, radiusY: 0, opacity: 0 };
        const grown = easeOut(p);
        return {
          colour,
          radiusX: RING_START[0] + (restX - RING_START[0]) * grown,
          radiusY: RING_START[1] + (restY - RING_START[1]) * grown,
          opacity: p < RING_PEAK_AT ? p / RING_PEAK_AT * RING_PEAK
            : RING_PEAK + (rest - RING_PEAK) * clamp((p - RING_PEAK_AT) / (1 - RING_PEAK_AT)),
        };
      });
    },
    star(index, time) {
      if (calm) return { scale: 1, opacity: clamp(time / CALM_FADE) };
      const p = (time - starTimes(level)[index]) / STAR_SECONDS;
      return { scale: spring(p), opacity: clamp(p / 0.25) };
    },
    averageOpacity: (time) => (calm ? clamp(time / CALM_FADE) : 1),
  };
}

export const trophyTimeOnCelebration = (hasNewRecord) => NEW_RECORD_TIME + (hasNewRecord ? TROPHY_AFTER_RECORD : 0);

// MARK: Badges and the Summary

const BADGE_SECONDS = 0.35, BADGE_FROM = 0.85;
export function badgeEntrance(start, time, calm) {
  if (calm) return { scale: 1, opacity: clamp((time - start) / CALM_FADE) };
  const p = (time - start) / BADGE_SECONDS;
  return { scale: BADGE_FROM + (1 - BADGE_FROM) * spring(p), opacity: clamp(p * 3) };
}

const FILL_SECONDS = 0.6, GLINT_TIME = 0.6, GLINT_SECONDS = 0.4;
export const NEW_RECORD_TIME_ON_SUMMARY = 0.75;
export const TROPHY_TIME_AFTER_PRACTICE = 0.3;
export const trophyTimeOnSummary = (hasNewRecord) => NEW_RECORD_TIME_ON_SUMMARY + (hasNewRecord ? TROPHY_AFTER_RECORD : 0);
export function summaryMotion(calm) {
  return {
    fill: (time) => (calm ? 1 : easeOut(time / FILL_SECONDS)),
    groupOpacity: (time) => (calm ? clamp(time / CALM_FADE) : 1),
    glint(time) {
      if (calm) return { scale: 1, opacity: clamp((time - GLINT_TIME) / CALM_FADE) };
      const p = (time - GLINT_TIME) / GLINT_SECONDS;
      return { scale: spring(p), opacity: clamp(p / 0.25) };
    },
  };
}

/** Everything on an end screen stands still after this. */
export const SETTLED_AFTER = NEW_RECORD_TIME + TROPHY_AFTER_RECORD + BADGE_SECONDS + 0.1;

// MARK: The progress at 5, 10, 15 and 20 right answers

export const MILESTONE_SECONDS = 0.4;
const BAND_SECONDS = 0.3, LAST_STEP_SECONDS = 0.2, GLOW_PEAK_TIME = 0.06, GLOW_PEAKS = [0.45, 0.60, 0.75, 0.95];
export function milestone(correctCount, time, calm) {
  const peak = GLOW_PEAKS[correctCount / TUNING.progressMilestoneStep - 1];
  const shape = calm ? Math.min(time / 0.1, 1, (MILESTONE_SECONDS - time) / 0.1)
    : time < GLOW_PEAK_TIME ? time / GLOW_PEAK_TIME : 1 - (time - GLOW_PEAK_TIME) / (MILESTONE_SECONDS - GLOW_PEAK_TIME);
  return {
    filled: correctCount - 1 + (calm ? 1 : easeOut(time / LAST_STEP_SECONDS)),
    /** How far the band of light has run over the filled part, or null. */
    band: calm || time > BAND_SECONDS ? null : easeOut(time / BAND_SECONDS),
    glow: clamp(shape) * peak,
  };
}

// MARK: Sounds

const BOOM_CUE_TIME = 0.48;

/**
 * The sounds of an end screen, as { time, sound }, in order. `screen` is the report's. A new trophy silences the record,
 * and the bang on level 10 the plane and the stars. With reduced motion the stars come close together.
 */
export function sounds({ screen, level, stars, hasNewRecord, hasTrophies, calm }) {
  const list = [];
  if (screen === "celebration") {
    if (hasBoom(level)) list.push({ time: calm ? 0 : BOOM_CUE_TIME, sound: "boom" });
    else {
      if (!calm) list.push({ time: 0, sound: "flyby" });
      const times = calm ? [0, 0.12, 0.24] : starTimes(level);
      times.slice(0, stars).forEach((time, index) => list.push({ time, sound: `star-${index + 1}` }));
    }
  }
  if (hasNewRecord && !hasTrophies) list.push({ time: screen === "celebration" ? NEW_RECORD_TIME : GLINT_TIME, sound: "new-record" });
  if (hasTrophies) {
    const time = { celebration: trophyTimeOnCelebration, summary: trophyTimeOnSummary }[screen]?.(hasNewRecord) ?? TROPHY_TIME_AFTER_PRACTICE;
    list.push({ time, sound: "new-trophy" });
  }
  return list;
}
