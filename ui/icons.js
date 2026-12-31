// The icons, drawn for the web: Apple's own may not be used outside Apple's platforms.

import { drawing } from "./dom.js";

const icon = (markup) => () => drawing("0 0 24 24", markup, "icon");
const line = (path, width = 3) => `<path d="${path}" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const ring = (y, r, width) => `<circle cx="12" cy="${y}" r="${r}" fill="none" stroke="currentColor" stroke-width="${width}"/>`;

export const FLAME = "M12 2C12.6 5.6 16.8 7.6 16.8 12.6C16.8 15.25 14.65 17.6 12 17.6C9.35 17.6 7.2 15.35 7.2 13C7.2 10.4 8.8 9.4 9.2 6.8C10.2 7.8 11 9.2 11 10.8C12 9 12.4 5.8 12 2Z";

export const pauseIcon = icon(`<rect x="5.5" y="4" width="4.5" height="16" rx="1.3" fill="currentColor"/><rect x="14" y="4" width="4.5" height="16" rx="1.3" fill="currentColor"/>`);
export const closeIcon = icon(line("M5.5 5.5 18.5 18.5M18.5 5.5 5.5 18.5"));
export const checkIcon = icon(line("M4.5 12.5 9.8 18 19.5 6.5", 3.6));
export const clockIcon = icon(ring(12, 9, 2.8) + line("M12 7V12.3H15.6", 2.6));
export const stopwatchIcon = icon(ring(13.5, 8, 2) + line("M12 13.5V9M9.5 2.5H14.5M12 2.5V5.5M18.3 5.8 19.6 7.1", 2));
export const deleteIcon = icon(line("M8.6 5H19.5A2 2 0 0 1 21.5 7V17A2 2 0 0 1 19.5 19H8.6L2.5 12ZM11.5 9.2 17 14.8M17 9.2 11.5 14.8", 2));
export const warningIcon = icon(`<path fill="currentColor" fill-rule="evenodd" d="M10.3 3.4a2 2 0 0 1 3.4 0l8.4 14.5a2 2 0 0 1-1.7 3H3.6a2 2 0 0 1-1.7-3ZM10.8 8.5l.4 6h1.6l.4-6ZM12 16a1.3 1.3 0 1 0 0 2.6A1.3 1.3 0 0 0 12 16Z"/>`);
export const lockIcon = icon(`<rect x="4.5" y="10.5" width="15" height="12" rx="3" fill="currentColor"/>${line("M7.8 10.5V7.8A4.2 4.2 0 0 1 16.2 7.8V10.5", 2.7)}`);
export const flameIcon = icon(`<path d="${FLAME}" fill="currentColor" transform="translate(-3.6 -.2) scale(1.3)"/>`);
export const trophyIcon = icon(`<path transform="translate(-3.6 -3.6) scale(1.3)" fill="currentColor" fill-rule="evenodd" d="M7 3H17V4.8H20.8V7.2A4.6 4.6 0 0 1 16.6 11.8A5.4 5.4 0 0 1 13.3 14.6V18H16.2V20.8H7.8V18H10.7V14.6A5.4 5.4 0 0 1 7.4 11.8A4.6 4.6 0 0 1 3.2 7.2V4.8H7ZM5 6.6V7.2A2.8 2.8 0 0 0 7 9.9V6.6ZM19 6.6V7.2A2.8 2.8 0 0 1 17 9.9V6.6Z"/>`);
export const settingsIcon = icon(`${ring(12, 6, 5)}<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="4" stroke-dasharray="3.53 3.54" transform="rotate(-11.2 12 12)"/>`);

/** The mastery map's button, as in 1.4: the same nine squares for everyone. */
export function mapIcon() {
  const mastered = "#4DFFA6", almost = "#7DFFE3";
  const colours = [mastered, almost, almost, almost, mastered, "#FFB24D", mastered, "#FF3D9A", "#120A36"];
  return drawing("0 0 24 24", colours.map((colour, i) =>
    `<rect x="${(i % 3) * 8.5 + 0.25}" y="${Math.floor(i / 3) * 8.5 + 0.25}" width="6.5" height="6.5" rx="1.4" fill="${colour}" stroke="#C4BAFF" stroke-opacity=".5" stroke-width=".5"/>`).join(""), "map-icon");
}
