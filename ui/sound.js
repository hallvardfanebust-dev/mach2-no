// The sounds of the end screens, unless «Sound effects» is off. A browser only lets sound start after a tap, so everything waits for the first one.

import { soundIsOn } from "../profile.js";

const NAMES = ["flyby", "star-1", "star-2", "star-3", "boom", "new-record", "new-trophy"];

let context = null;
const buffers = new Map();
const playing = new Set();

async function load() {
  await Promise.all(NAMES.map(async (name) => {
    const response = await fetch(new URL(`../sounds/${name}.wav`, import.meta.url));
    if (!response.ok) throw new Error(`${name}: ${response.status}`);
    buffers.set(name, await context.decodeAudioData(await response.arrayBuffer()));
  }));
}

/** Called on every tap: the browser may also have stopped the sound while the page was in the background. */
export function allowSound() {
  if (context === null) {
    if (!globalThis.AudioContext) return;
    context = new AudioContext();
    load().catch((error) => console.warn("Sounds", error));
  }
  if (context.state !== "running") context.resume().catch(() => {});
}

/** A sound that is not ready is left out, never played late. */
export function playSound(name) {
  const buffer = buffers.get(name);
  if (!buffer || context.state !== "running" || !soundIsOn()) return;
  const source = new AudioBufferSourceNode(context, { buffer });
  source.connect(context.destination);
  source.onended = () => playing.delete(source);
  playing.add(source);
  source.start();
}

export function stopSounds() {
  for (const source of playing) source.stop();
}
