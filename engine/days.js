// Days and days in a row. A day is a whole number, yyyymmdd, for example 20261227: the date on the player's own clock.

import { TUNING } from "./tuning.js";

const DAY_MS = 86400000;

/** Midnight UTC of a day. UTC has no summer time, so counting days never goes wrong. */
function utcTime(day) {
  const date = new Date(0);
  date.setUTCFullYear(Math.trunc(day / 10000), (Math.trunc(day / 100) % 100) - 1, day % 100);
  return date.getTime();
}

function dayFromUTC(time) {
  const date = new Date(time);
  return date.getUTCFullYear() * 10000 + (date.getUTCMonth() + 1) * 100 + date.getUTCDate();
}

/** The date on this device's clock at a time in milliseconds, as Date.now() gives. */
export function localDay(time) {
  const date = new Date(time);
  return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
}

/** Whether a saved number is a real date. */
export function isValidDay(day) {
  return Number.isSafeInteger(day) && day >= 10101 && dayFromUTC(utcTime(day)) === day;
}

export function addDays(day, count) {
  return dayFromUTC(utcTime(day) + count * DAY_MS);
}

/** Whole days from `earlier` to `later`; negative when they are the other way round. */
export function daysBetween(earlier, later) {
  return Math.round((utcTime(later) - utcTime(earlier)) / DAY_MS);
}

/** The ISO week, Monday to Sunday, as year × 100 + week. */
export function isoWeek(day) {
  const time = utcTime(day);
  const weekday = (new Date(time).getUTCDay() + 6) % 7;
  // The week belongs to the year its Thursday is in.
  const thursday = new Date(time + (3 - weekday) * DAY_MS);
  const year = thursday.getUTCFullYear();
  const january1 = new Date(0);
  january1.setUTCFullYear(year, 0, 1);
  return year * 100 + 1 + Math.floor((thursday.getTime() - january1.getTime()) / DAY_MS / 7);
}

/**
 * Days in a row, counted backwards. Today counts if it is active; otherwise counting starts yesterday, because today
 * is not over. One day without playing in each ISO week is forgiven, but adds nothing.
 */
export function dailyStreak(activeDays, today) {
  if (activeDays.size === 0) return 0;
  const earliest = Math.min(...activeDays);
  let day = activeDays.has(today) ? today : addDays(today, -1);
  let count = 0;
  const freezesUsed = new Map();
  while (day >= earliest) {
    if (activeDays.has(day)) {
      count += 1;
    } else {
      const week = isoWeek(day);
      const used = freezesUsed.get(week) ?? 0;
      if (used >= TUNING.freezesPerWeek) break;
      freezesUsed.set(week, used + 1);
    }
    day = addDays(day, -1);
  }
  return count;
}
