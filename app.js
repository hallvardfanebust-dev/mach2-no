// Starts the game and moves between the screens.

import { localDay } from "./engine/days.js";
import { roundEndReport } from "./engine/result.js";
import { fetchNewVersion, startOffline } from "./offline.js";
import { answerInstallCard, installCardIsAnswered, loadPlayer, savePlayer } from "./profile.js";
import { memoryStore, savedStore } from "./store.js";
import { h, reducesMotion } from "./ui/dom.js";
import { dataErrorScreen } from "./ui/data-error.js";
import { endScreen } from "./ui/end.js";
import { installCardSheet, isInstalled, isTouchDevice, markWindow } from "./ui/install.js";
import { levelCardSheet } from "./ui/level-card.js";
import { levelsScreen } from "./ui/levels.js";
import { mapScreen } from "./ui/map.js";
import { playerScreen } from "./ui/player.js";
import { practiceScreen } from "./ui/practice.js";
import { roundScreen } from "./ui/round.js";
import { helpScreen, privacyScreen, settingsScreen } from "./ui/settings.js";
import { allowSound } from "./ui/sound.js";
import { languageFor, useTexts } from "./ui/text.js";
import { trophiesScreen } from "./ui/trophies.js";

const root = document.getElementById("game");
let store = savedStore, summary, player, screen = null, card = null, shownDay = null;
/** The browser's own offer to put the game on the home screen. */
let installPrompt = null;

function show(next) {
  card = null;
  screen?.stop?.();
  screen = next;
  root.replaceChildren(next.element);
  document.querySelector("meta[name=theme-color]").content = next.colour;
  document.documentElement.style.background = next.colour;
  next.layout();
  next.start?.();
  updateBack();
}

function showLevels() {
  shownDay = localDay(Date.now());
  show(levelsScreen({
    summary, isSaving: store.isSaving, player, onSelect: openCard,
    onPlayer: () => showPlayer(showLevels), onPractice: showPractice, onMap: showMap, onTrophies: showTrophies, onSettings: showSettings,
  }));
  if (!installCardIsAnswered() && !isInstalled() && isTouchDevice()) openInstallCard();
}

/** «Create player» the first time, and the same screen to change the name or the plane later. */
function showPlayer(done) {
  show(playerScreen({
    player,
    onClose: player ? done : undefined,
    onDone: (chosen) => {
      player = chosen;
      savePlayer(chosen);
      done();
    },
  }));
}

const showPractice = () => show(practiceScreen({ onClose: showLevels, onChoose: playPractice }));
const showMap = () => show(mapScreen({ summary, onClose: showLevels, onPractice: showPractice }));
const showTrophies = () => show(trophiesScreen({ summary, onClose: showLevels }));

function showSettings() {
  show(settingsScreen({
    player, onClose: showLevels,
    onPlayer: () => showPlayer(showSettings),
    onPrivacy: () => show(privacyScreen({ onClose: showSettings })),
    onHelp: () => { fetchNewVersion(); show(helpScreen({ onClose: showSettings })); },
    onInstall: isInstalled() ? null : openInstallCard,
  }));
}

/** Lays a card over the screen. Until it is closed, nothing under it can be used. */
function openOverlay(content, focus, className = "") {
  const opener = document.activeElement;
  const dim = h("div", { class: `card-dim ${className}`, click: (event) => { if (event.target === dim) closeCard(); } }, content);
  card = { dim, opener, onBack: closeCard };
  for (const child of screen.element.children) child.inert = true;
  screen.element.append(dim);
  // The card is still on its way up, and the browser must not scroll the page to meet it.
  focus.focus({ preventScroll: true });
  updateBack();
}

function openCard(number) {
  if (card) return;
  const sheet = levelCardSheet({ number, summary, onClose: closeCard, onStart: (isPractice) => play(number, isPractice) });
  openOverlay(sheet.element, sheet.focus);
}

function openInstallCard() {
  if (card) return;
  answerInstallCard();
  // The browser's offer can be used once.
  const sheet = installCardSheet({ prompt: installPrompt, onUsed: () => { installPrompt = null; }, onClose: closeCard });
  openOverlay(sheet.element, sheet.focus, "install-dim");
}

function closeCard() {
  const { dim, opener } = card;
  card = null;
  for (const child of screen.element.children) child.inert = false;
  opener?.focus({ preventScroll: true });
  dim.classList.add("closing");
  dim.inert = true;
  if (reducesMotion()) dim.remove();
  else dim.addEventListener("animationend", () => dim.remove());
  updateBack();
}

function play(number, isPractice) {
  show(roundScreen({ number, isPractice, summary, onAbort: showLevels, onEnd: (result) => endRound(result, isPractice) }));
}

/** «Practice» from Levels is never saved, as on iPhone. */
function playPractice(practice) {
  show(roundScreen({
    practice, summary, onAbort: showLevels,
    onEnd: (result, total) => show(endScreen({
      report: roundEndReport(result, summary), saved: Promise.resolve([]), plane: player.plane, practice: true, total,
      onLevels: showLevels, onPlay: () => playPractice(practice),
    })),
  }));
}

/** The screen comes at once, and the round is saved while the stars fly in. */
function endRound(result, isPractice) {
  const report = roundEndReport(result, summary);
  const saved = store.record(result, Date.now()).then((recorded) => {
    summary = recorded.summary;
    // Asks the browser not to clear the saved rounds when the device is short of space. Some browsers say no.
    navigator.storage?.persist?.().catch(() => {});
    return recorded.newTrophies;
  });
  saved.catch((error) => console.error("Not saved", error));
  show(endScreen({ report, saved, plane: player.plane, onLevels: showLevels, onPlay: (number) => play(number, isPractice) }));
}

// MARK: The back button

/**
 * Android's back button closes the card, asks about quitting, or goes to Levels, instead of leaving the game. Two things
 * catch it whenever Levels is not alone on the screen. One extra page in the browser's history works in every browser, and
 * for the back arrow on a computer. But Chrome skips that page when the screen has not been touched since the last press,
 * so the second press would leave the game. A CloseWatcher, where there is one, gets the phone's button first and has no such limit.
 */
let watcher = null;
let hasExtraPage = false, removesExtraPage = false;
const isOnLevels = () => card === null && !screen.onBack;

function updateBack() {
  if ("CloseWatcher" in window) updateWatcher();
  updateHistory();
}

function updateWatcher() {
  if (!isOnLevels() && !watcher) {
    watcher = new CloseWatcher();
    watcher.onclose = () => {  // Each one catches a single press.
      watcher = null;
      (card ?? screen).onBack?.();
      updateBack();
    };
  } else if (isOnLevels() && watcher) {
    watcher.onclose = null;
    watcher.destroy();
    watcher = null;
  }
}

function updateHistory() {
  if (removesExtraPage) return;
  if (!isOnLevels() && !hasExtraPage) {
    history.pushState("game", "");
    hasExtraPage = true;
  } else if (isOnLevels() && hasExtraPage) {
    removesExtraPage = true;
    history.back();
  }
}

addEventListener("popstate", () => {
  hasExtraPage = history.state === "game";
  if (removesExtraPage) removesExtraPage = false;
  else if (!hasExtraPage) (card ?? screen).onBack?.();
  updateBack();
});

// MARK: Keys, taps and the page itself

addEventListener("keydown", (event) => {
  if (event.key === "Escape") event.preventDefault();  // Handled below and on the screens. A CloseWatcher would take it for the back button too.
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || !screen) return;
  if (event.key === "Escape" && card) closeCard();
  // A chosen button takes Enter and Space itself.
  else if (event.key === "Enter" && !card && screen.onEnter && !event.target.closest("button, a, input")) screen.onEnter();
  else if (!screen.onKey?.(event)) return;
  event.preventDefault();
});
// For a finger, only lifting it counts as a tap that may start sound.
for (const type of ["pointerup", "keydown"]) addEventListener(type, allowSound, { capture: true, passive: true });

const becameInactive = () => screen?.onInactive?.();
addEventListener("blur", becameInactive);
addEventListener("pagehide", becameInactive);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) becameInactive();
  // A new day changes the days in a row.
  else if (screen && player && isOnLevels() && shownDay !== localDay(Date.now())) showLevels();
});
addEventListener("resize", () => { markWindow(); screen?.layout(); });

addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
});

async function start() {
  markWindow();
  if (await startOffline()) return;
  const address = new URLSearchParams(location.search);
  const language = languageFor(address.get("lang") ?? navigator.language);
  document.documentElement.lang = language;
  const texts = await fetch(new URL(`text/${language}.json`, import.meta.url));
  if (!texts.ok) throw new Error(`Texts: ${texts.status}`);
  useTexts(language, await texts.json());
  // The sizes are measured with the game's own font. Without it the game still works.
  await document.fonts.load("900 20px Game").catch(() => {});
  if (history.state === "game") hasExtraPage = true;
  player = loadPlayer();
  await openSaved();
}

/** Someone who has played before is told when the saved rounds cannot be read, so it never looks as if they are gone. */
async function openSaved() {
  try {
    summary = await store.summary();
  } catch (error) {
    console.error("Cannot save", error);
    if (player) show(dataErrorScreen({ onRetry: openSaved, onPlay: playWithoutSaving }));
    else await playWithoutSaving();
    return;
  }
  showFirst();
}

async function playWithoutSaving() {
  store = memoryStore();
  summary = await store.summary();
  showFirst();
}

function showFirst() {
  if (player) showLevels();
  else showPlayer(showLevels);
}

start();
