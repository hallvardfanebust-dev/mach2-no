// The round on the screen. The engine decides everything; this file draws its state, sends it what the player does with
// the time it happened, and wakes it when a time is up.

import { TUNING, isProgressMilestone } from "../engine/tuning.js";
import { daysSinceSeen } from "../engine/summary.js";
import { freePractice, level as makeLevel } from "../engine/levels.js";
import { practiceQueue } from "../engine/queue.js";
import { SystemGenerator } from "../engine/random.js";
import { Round, microseconds } from "../engine/round.js";
import { h, mainButton, reducesMotion, roundButton, secondaryButton } from "./dom.js";
import { closeIcon, deleteIcon, pauseIcon, stopwatchIcon } from "./icons.js";
import { correctMark, hintLine, missMark } from "./marks.js";
import { MILESTONE_SECONDS, clamp, milestone } from "./motion.js";
import { gameBackground, textOnSky } from "./palette.js";
import { lifeDrawing } from "./plane.js";
import { levelName, numbers, secondsText, t } from "./text.js";

const LARGEST_EQUATION = 96;
const now = () => microseconds(performance.now());

/** «Paused» and «Quit this round?»: the same panel and buttons over the dimmed round. */
function dialog(title, onKeepPlaying, onQuit) {
  const keepPlaying = mainButton(t("Keep playing"), onKeepPlaying);
  const element = h("div", { class: "dialog-dim" }, h("div", { class: "dialog", role: "dialog", "aria-modal": "true", "aria-label": title },
    h("h2", {}, title), keepPlaying, secondaryButton(t("Quit round"), onQuit)));
  return { element, focus: () => keepPlaying.focus({ preventScroll: true }) };
}

function newRound(level, summary, practice) {
  const generator = new SystemGenerator();
  if (practice) return new Round({ level, queue: practiceQueue(practice, summary.histories, generator), now, generator });
  return Round.draw({
    level, histories: summary.histories, daysSince: daysSinceSeen(summary, Date.now()), now, generator,
  });
}

/**
 * `onEnd` gets the result of a passed or failed round, and how many problems it had. `onAbort` is called when a round
 * ends with nothing to save. `practice` is a choice from «Choose problems»; the level is not used then.
 */
export function roundScreen({ number, isPractice, practice = null, summary, onEnd, onAbort }) {
  const level = practice ? freePractice() : makeLevel(number, { practice: isPractice });
  const round = newRound(level, summary, practice);
  /** 25 in a round, 10 for one times table in order. */
  const total = round.remainingCount;

  // MARK: The page

  const progressFill = h("div", { class: "bar-fill" }), progressText = h("div", { class: "progress-text" });
  const band = h("div", { class: "light-band" });
  const progress = h("div", { class: "progress", role: "img" }, h("div", { class: "bar progress-bar" }, progressFill), progressText);
  progressFill.append(band);
  const lives = h("div", { class: "lives", role: "img" });
  const pauseButton = roundButton(pauseIcon(), t("Pause"), () => send({ type: "pause" }));
  const header = h("header", { class: "round-header" },
    h("div", { class: "round-buttons" }, pauseButton, roundButton(closeIcon(), t("Quit Round"), requestQuit)), progress, lives);

  const equation = h("div", { class: "equation" }), countdown = h("div", { class: "countdown" });
  const equationRow = h("div", { class: "equation-row" }, equation, countdown);
  const timeFill = h("div", { class: "bar-fill" });
  const problemArea = h("div", { class: "problem-area" }, equationRow,
    level.timeLimitMs === null ? null : h("div", { class: "bar time-bar" }, timeFill));

  const digitKey = (digit) => h("button", { type: "button", class: "key", "data-digit": digit }, numbers.whole(digit));
  const keypad = h("div", { class: "keypad", pointerdown: keyDown, click: keyActivated },
    ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map(digitKey), h("span", {}), digitKey(0),
    h("button", { type: "button", class: "key", "data-delete": true, "aria-label": t("Delete") }, deleteIcon()));

  // Without this the browser clicks whatever is under the finger when it lifts. After the last answer that is a button
  // on the next screen, and «Next level» would start by itself.
  keypad.addEventListener("touchstart", (event) => event.preventDefault(), { passive: false });

  const spoken = h("div", { class: "spoken", role: "status" });
  const measure = h("div", { class: "equation measure", "aria-hidden": "true" });
  const game = h("div", { class: "game" }, header, h("div", { class: "round-body" }, problemArea, keypad), measure);
  const element = h("div", { class: "screen round" }, game, spoken);
  const [top, bottom] = gameBackground(level.number);
  element.style.background = `linear-gradient(${top}, ${bottom})`;
  element.style.setProperty("--ink", textOnSky(level.number));

  // MARK: What the player does

  let isAskingToQuit = false, resumesAfterQuestion = false;

  function type(digit, at) {
    const fraction = timeLeft(at);
    send({ type: "digit", digit, at }, fraction);
  }

  /** A key counts when the finger goes down, not when it lifts. */
  function keyDown(event) {
    const key = event.target.closest(".key");
    if (!key || event.button !== 0) return;
    event.preventDefault();
    // A finger gives no click (see below), a mouse does.
    key.expectsClick = event.pointerType !== "touch";
    if (key.dataset.digit === undefined) send({ type: "delete" });
    else type(key.dataset.digit, microseconds(event.timeStamp));
    key.classList.add("pressed");
    const lift = (end) => {
      if (end.pointerId !== event.pointerId) return;
      key.classList.remove("pressed");
      removeEventListener("pointerup", lift);
      removeEventListener("pointercancel", lift);
    };
    addEventListener("pointerup", lift);
    addEventListener("pointercancel", lift);
  }

  /** A key chosen without pressing it, as from a screen reader. */
  function keyActivated(event) {
    const key = event.target.closest(".key");
    if (!key) return;
    if (!key.expectsClick) {
      if (key.dataset.digit === undefined) send({ type: "delete" });
      else type(key.dataset.digit, microseconds(event.timeStamp));
    }
    key.expectsClick = false;
  }

  const endsNow = () => round.state.endsRound === true;

  /** Pauses first and then asks. A round already lost ends at once. */
  function requestQuit() {
    if (isAskingToQuit) return;
    if (endsNow()) { send({ type: "abort" }); return; }
    resumesAfterQuestion = round.state.name !== "paused";
    isAskingToQuit = true;
    send({ type: "pause" });
  }

  function keepPlaying() {
    isAskingToQuit = false;
    if (resumesAfterQuestion) send({ type: "resume" });
    else draw();
  }

  function quit() {
    isAskingToQuit = false;
    send({ type: "abort" });
  }

  function onKey(event) {
    if (event.key === "Escape") {
      if (isAskingToQuit) keepPlaying(); else requestQuit();
    } else if (shownDialog) {
      return false;
    } else if (/^[0-9]$/.test(event.key)) type(event.key, microseconds(event.timeStamp));
    else if (event.key === "Backspace" || event.key === "Delete") send({ type: "delete" });
    else if (event.key === " ") send({ type: "pause" });
    else return false;
    return true;
  }

  // MARK: The engine

  let timer = null, frame = null, isOver = false;
  /** Where the time bar stopped when the answer came. */
  let stoppedAt = 1;
  let milestoneStart = null;

  /** The share of the time left. It only shows the time; the engine decides when it is up. */
  function timeLeft(at) {
    const { state } = round;
    if (state.name === "showingProblem" && state.deadline !== null) return clamp((state.deadline - at) / microseconds(level.timeLimitMs));
    if (["showingWrongAnswer", "revealing", "showingCorrectAnswer"].includes(state.name)) return stoppedAt;
    return 1;
  }

  function send(event, fraction = 0) {
    if (isOver) return;
    const before = round.state, correctBefore = round.correctCount, correctionsBefore = round.wrongCorrections;
    round.handle(event);
    const { state } = round;
    if (state === before && event.type !== "tick") { draw(); return; }
    if (before.name === "showingProblem" && state.name !== "showingProblem") {
      stoppedAt = state.reason === "timeOut" ? 0 : fraction;
      if (state.name === "showingWrongAnswer") spoken.textContent = t("Wrong");
      else if (state.reason === "timeOut") spoken.textContent = t("Too late");
    }
    if (round.wrongCorrections > correctionsBefore) spoken.textContent = t("Wrong");
    // Not on the last answer of a round shorter than 25: the end screen comes then.
    if (round.correctCount > correctBefore && isProgressMilestone(round.correctCount) && round.correctCount < total) {
      milestoneStart = performance.now();
    }

    clearTimeout(timer);
    if (round.result) {
      stop();
      if (round.result.outcome === "aborted") onAbort(); else onEnd(round.result, total);
      return;
    }
    if (state.name === "awaitingDisplay" && state !== before) tellWhenDrawn(round.displaySerial);
    // A timer may ring a little early. The engine then does nothing, and this sets it again.
    if (round.nextDeadline !== null) timer = setTimeout(() => send({ type: "tick", at: now() }), Math.max(0, (round.nextDeadline - now()) / 1000));
    draw();
  }

  /** The time starts when the problem can be seen: right after the frame it is drawn in. */
  function tellWhenDrawn(serial) {
    requestAnimationFrame(() => {
      const channel = new MessageChannel();
      channel.port1.onmessage = () => {
        channel.port1.close();
        if (round.state.name === "awaitingDisplay" && round.displaySerial === serial) send({ type: "displayed", at: now() });
      };
      channel.port2.postMessage(null);
    });
  }

  function stop() {
    isOver = true;
    clearTimeout(timer);
    cancelAnimationFrame(frame);
  }

  // MARK: Drawing

  let shownDialog = null, shownDialogName = null, shownLives = null, drawnState = null;

  function draw() {
    const { state } = round;
    const isCountingDown = state.name === "countdown";
    if (state !== drawnState) {
      drawnState = state;
      drawEquation(state);
      keypad.classList.toggle("idle", isCountingDown);
      if (isCountingDown) drawCountdown();
    }
    if (level.hasLives && shownLives !== round.livesLeft) {
      shownLives = round.livesLeft;
      lives.replaceChildren(...Array.from({ length: level.lives }, (_, index) => lifeDrawing(index < round.livesLeft)));
      lives.setAttribute("aria-label", t("Lives left: %@ of %@", numbers.whole(round.livesLeft), numbers.whole(level.lives)));
    }
    pauseButton.disabled = state.name === "paused" || endsNow();
    drawDialog(state);
    cancelAnimationFrame(frame);
    drawFrame();
  }

  function drawEquation({ name, problem, typed, reason }) {
    equation.style.visibility = problem ? "visible" : "hidden";
    equationRow.querySelector(".correction")?.remove();
    equationRow.querySelector(".late")?.remove();
    if (!problem) return;
    const isShown = name === "revealing" || name === "showingCorrectAnswer";
    const answer = h("span", { class: "answer" }, isShown ? numbers.whole(problem.answer) : (typed ?? []).map(numbers.whole).join(""));
    if (name === "showingCorrectAnswer") answer.append(correctMark());
    if (name === "showingWrongAnswer") answer.append(missMark("wrongAnswer"));
    equation.replaceChildren(...equationParts(problem), h("span", { class: "answer-place" }, answer));
    if (reason === "timeOut") equationRow.append(h("div", { class: "late" }, missMark("timeOut")));
    if (name === "awaitingCorrection") equationRow.append(h("div", { class: "correction" }, t("Type the right answer"), hintLine(problem.fact)));
    if (name === "awaitingDisplay") spoken.textContent = t("%@ times %@", numbers.whole(problem.left), numbers.whole(problem.right));
    if (name === "awaitingCorrection" && typed.length === 0) spoken.textContent = t("Type the right answer: %@", numbers.whole(problem.answer));
  }

  const equationParts = ({ left, right }) => [numbers.whole(left), "×", numbers.whole(right), "="].map((part) => h("span", {}, part));

  const countdownNumber = h("div", { class: "countdown-number" });
  function drawCountdown() {
    // «Practice» from Levels has no level.
    countdown.replaceChildren(countdownNumber, practice ? "" : h("div", { class: "countdown-level" }, levelName(level.number),
      ...(level.timeLimitMs === null ? [] : [h("span", {}, "·"), stopwatchIcon(), secondsText(level.timeLimitMs)])));
  }

  function drawDialog(state) {
    const name = isAskingToQuit ? "quit" : state.name === "paused" ? "paused" : null;
    if (name === shownDialogName) return;
    shownDialogName = name;
    shownDialog?.element.remove();
    shownDialog = name === null ? null
      : name === "quit" ? dialog(t("Quit this round?"), keepPlaying, quit)
      : dialog(t("Paused"), () => send({ type: "resume" }), requestQuit);
    game.inert = shownDialog !== null;
    if (shownDialog) {
      element.append(shownDialog.element);
      shownDialog.focus();
    }
  }

  /** What moves by itself: the countdown, the time bar and the light in the progress. */
  function drawFrame() {
    const { state } = round, at = now();
    countdown.hidden = state.name !== "countdown";
    if (!countdown.hidden) {
      countdownNumber.textContent = numbers.whole(Math.max(1, Math.ceil((state.endsAt - at) / 1000000)));
    }
    setFill(timeFill, timeLeft(at));
    const seconds = milestoneStart === null ? Infinity : Math.max(0, (performance.now() - milestoneStart) / 1000);
    if (seconds >= MILESTONE_SECONDS) milestoneStart = null;
    drawProgress(seconds);
    const isMoving = !countdown.hidden || milestoneStart !== null || (state.name === "showingProblem" && state.deadline !== null);
    if (isMoving) frame = requestAnimationFrame(drawFrame);
  }

  function drawProgress(seconds) {
    const count = round.correctCount;
    const light = seconds < MILESTONE_SECONDS ? milestone(count, seconds, reducesMotion()) : { filled: count, band: null, glow: 0 };
    const share = light.filled / total;
    setFill(progressFill, share);
    progress.style.setProperty("--glow", light.glow);
    band.hidden = light.band === null;
    // The fill is as wide as the bar and moved to the left, so the band's place is counted from where the bar begins.
    if (light.band !== null) {
      const width = progressFill.offsetWidth, filled = width * share;
      band.style.transform = `translateX(${width - filled - 24 + (filled + 24) * light.band - 24}px)`;
    }
    const text = `${numbers.whole(count)} / ${numbers.whole(total)}`;
    if (progressText.textContent !== text) {
      progressText.textContent = text;
      progress.setAttribute("aria-label", `${t("Progress")}: ${t("%@ of %@", numbers.whole(count), numbers.whole(total))}`);
    }
  }

  /** One size for the whole round: the largest where the longest problem fits. It never grows during a round. */
  let equationSize = LARGEST_EQUATION;
  function layout() {
    measure.style.fontSize = `${LARGEST_EQUATION}px`;
    measure.replaceChildren(...equationParts({ left: 10, right: 10 }), h("span", { class: "answer-place" }));
    const fits = Math.floor(LARGEST_EQUATION * problemArea.clientWidth / measure.offsetWidth * 2) / 2;
    equationSize = Math.min(equationSize, fits);
    game.style.setProperty("--equation", `${equationSize}px`);
  }

  return {
    element, layout, onKey, stop,
    colour: top,
    start() {
      // The row keeps its height before the first problem.
      equation.replaceChildren(...equationParts({ left: 10, right: 10 }), h("span", { class: "answer-place" }));
      send({ type: "start" });
    },
    onInactive: () => send({ type: "inactive" }),
    onBack: () => (isAskingToQuit ? keepPlaying() : requestQuit()),
  };
}

export function setFill(fill, share) {
  fill.style.visibility = share > 0 ? "" : "hidden";
  fill.style.transform = `translateX(${(clamp(share) - 1) * 100}%)`;
}
