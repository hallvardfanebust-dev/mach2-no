// The player and the settings, in the browser's small store (localStorage). The saved rounds are in store.js.
// Where the browser cannot save, the values are kept until the page closes.

import { planeFromStored, validatedName } from "./engine/player.js";

const PLAYER = "mach2.player", SOUND = "mach2.sound", CARD = "mach2.install";
const kept = new Map();

function read(key) {
  if (kept.has(key)) return kept.get(key);
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key, value) {
  kept.set(key, value);
  try {
    localStorage.setItem(key, value);
  } catch (error) {
    console.warn("Not saved", error);
  }
}

/** { name, plane }, or null before «Create player». */
export function loadPlayer() {
  try {
    const stored = JSON.parse(read(PLAYER));
    const name = validatedName(String(stored.name));
    return name === null ? null : { name, plane: planeFromStored(stored.plane) };
  } catch {
    return null;
  }
}

export const savePlayer = ({ name, plane }) => write(PLAYER, JSON.stringify({ name, plane }));
export const soundIsOn = () => read(SOUND) !== "off";
export const setSound = (isOn) => write(SOUND, isOn ? "on" : "off");
/** The card about the home screen is offered once. */
export const installCardIsAnswered = () => read(CARD) === "answered";
export const answerInstallCard = () => write(CARD, "answered");
