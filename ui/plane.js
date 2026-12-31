// The player's paper plane, the small planes that are lives, and one star, copied from the iPhone app's drawings.

import { drawing, uniqueID } from "./dom.js";

export const PLANE_BOUNDS = { x: 26.2, y: 36, width: 54.5, height: 46.7 };
/** The corners of the plane's keel and nose, for turning it along the path. */
export const PLANE_FOLD = { tail: { x: (40.7 + 43.6) / 2, y: (55 + 57.9) / 2 }, nose: { x: 80.7, y: 36 } };

const PARTS = ["80.7,36 26.2,53 40.7,55", "80.7,36 40.7,55 43.6,57.9", "40.7,55 43.6,57.9 35.9,68.3", "80.7,36 43.6,57.9 47.8,82.7"];
/** Far wing, stripe, keel and near wing. Two colours are a gradient. */
const PAINT = {
  glow: [["#8B5CFF", "#FF3D9A"], ["#6A2A9E"], ["#3A2A9E", "#1F1270"], ["#3D7BFF", "#22D3FF"]],
  magenta: [["#FF3D9A"], ["#7A1F5A"], ["#2A0C6E"], ["#8B5CFF"]],
  sunset: [["#FFB24D"], ["#9E3A2A"], ["#5A1240"], ["#FF3D9A"]],
  lime: [["#B6F23C"], ["#2A7A4E"], ["#11405A"], ["#22D3FF"]],
};

/** The plane as markup, for use inside other drawings. */
export function planeMarkup(plane) {
  return PARTS.map((points, index) => {
    const [from, to] = PAINT[plane][index];
    if (to === undefined) return `<polygon points="${points}" fill="${from}"/>`;
    const id = uniqueID();
    // Corner to corner on the wings, top to bottom on the keel.
    return `<linearGradient id="${id}" x2="${index === 2 ? 0 : 1}" y2="1"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>
      <polygon points="${points}" fill="url(#${id})"/>`;
  }).join("");
}

export function planeDrawing(plane, className) {
  const { x, y, width, height } = PLANE_BOUNDS;
  return drawing(`${x} ${y} ${width} ${height}`, planeMarkup(plane), className);
}

/** One life: a small plane while it is left, an empty outline once it is used. */
export function lifeDrawing(isLeft) {
  const fill = (colour) => (isLeft ? colour : "none"), edge = isLeft ? "#120A36" : "#C4BAFF";
  return drawing("-6 -6 132 82", `<g stroke="${edge}" stroke-width="7" stroke-linejoin="round">
    <polygon points="120,22 0,0 48,30" fill="${fill("#FF3D9A")}"/><polygon points="120,22 48,30 34,66" fill="${fill("#22D3FF")}"/></g>`, "life");
}

const RAYS = "50,0 52.4,47.6 100,50 52.4,52.4 50,100 47.6,52.4 0,50 47.6,47.6";

/** Four long rays, four short ones and a bright core, in a soft glow. Without `glow`: a star not earned. */
export function starDrawing({ glow = null, ray = "#FFFFFF" }) {
  const id = uniqueID();
  const light = glow === null ? "" : `<radialGradient id="${id}"><stop stop-color="${glow}" stop-opacity=".95"/>
    <stop offset=".3" stop-color="${glow}" stop-opacity=".4"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/></radialGradient>
    <circle cx="50" cy="50" r="48" fill="url(#${id})"/>`;
  return drawing("0 0 100 100", `${light}<g fill="${ray}"><polygon points="${RAYS}"/>
    <polygon points="${RAYS}" transform="translate(50 50) rotate(45) scale(.5) translate(-50 -50)" opacity=".75"/>
    <circle cx="50" cy="50" r="6.5"/></g>`, "star");
}
