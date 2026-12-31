// One round. Every event with a time is judged by that time, not by the order events arrive in.
//
// The round never waits by itself: the caller waits until `nextDeadline` and then sends a "tick".
//
// All times are whole microseconds from any fixed start; `microseconds(event.timeStamp)` makes them from what the
// browser gives. Whole numbers mean that a time exactly on a limit is always judged the same way.
//
// Left out from the iPhone app's engine: reading aloud and answering by voice.

import { TUNING } from "./tuning.js";
import { ProblemQueue } from "./queue.js";
import { factPool } from "./facts.js";
import { digitValue, judge } from "./answer.js";

export function microseconds(ms) {
  return Math.round(ms * 1000);
}

/** How long each answer stays on screen, in milliseconds. None of it counts as the player's time. */
export const STANDARD_PACING = Object.freeze({
  correctAnswerDisplayMs: TUNING.correctAnswerDisplayMs,
  pauseBeforeNextProblemMs: TUNING.pauseBeforeNextProblemMs,
  wrongAnswerDisplayMs: TUNING.wrongAnswerDisplayMs,
  revealMs: TUNING.revealMs,
});

/*
 * The states, by `state.name`:
 *   ready
 *   countdown             endsAt
 *   awaitingDisplay       problem            the caller draws it, then sends "displayed" with the time it was drawn
 *   showingProblem        problem, displayedAt, deadline (null without a limit), typed (the digits so far)
 *   showingCorrectAnswer  problem, endsAt
 *   betweenProblems       endsAt
 *   showingWrongAnswer    problem, typed, endsAt, endsRound
 *   revealing             problem, reason, endsAt, endsRound      the right answer after a miss; the life is gone
 *   awaitingCorrection    problem, typed     practice only: the player types the right answer, with no time and no life
 *   paused
 *   passed, failed, aborted
 */
export class Round {
  #level; #pacing; #queue; #generator; #now;
  #state = Object.freeze({ name: "ready" });
  #events = [];
  #livesLeft;
  #displaySerial = 0;
  #wrongCorrections = 0;
  #failureReason = null;
  #missedFact = null;
  /** A correction paused before it was typed. It comes back after the countdown. */
  #pausedCorrection = null;
  /** A miss in practice paused before the right answer had been shown in full. It is shown again after the countdown. */
  #pausedReveal = null;

  /** `now` gives the time in microseconds. */
  constructor({ level, queue, pacing = STANDARD_PACING, now, generator }) {
    this.#level = level;
    this.#queue = queue;
    this.#pacing = pacing;
    this.#now = now;
    this.#generator = generator;
    this.#livesLeft = level.lives;
  }

  /** A round with problems drawn for the level. */
  static draw({ level, histories, daysSince, pacing, now, generator }) {
    const queue = ProblemQueue.draw(factPool(level.number), histories, { daysSince, generator });
    return new Round({ level, queue, pacing, now, generator });
  }

  get level() { return this.#level; }
  get state() { return this.#state; }
  /** Every correct answer { fact, ms } and miss { fact, reason } so far, in order. */
  get events() { return this.#events; }
  get livesLeft() { return this.#livesLeft; }
  get livesUsed() { return this.#level.lives - this.#livesLeft; }
  get correctCount() { return this.#events.filter((event) => event.reason === undefined).length; }
  get remainingCount() { return this.#queue.count; }
  get remainingProblems() { return [...this.#queue.problems]; }
  /** Goes up each time a problem is about to be shown, also when the same one comes back after a pause. */
  get displaySerial() { return this.#displaySerial; }
  /** Wrong answers while correcting, so the screen can say «Wrong» each time. */
  get wrongCorrections() { return this.#wrongCorrections; }

  /** When the caller should send the next "tick", or null. */
  get nextDeadline() {
    return this.#state.endsAt ?? this.#state.deadline ?? null;
  }

  /** The finished round, or null while it is going. */
  get result() {
    const outcome = this.#state.name;
    if (outcome !== "passed" && outcome !== "failed" && outcome !== "aborted") return null;
    const failed = outcome === "failed";
    return Object.freeze({
      level: this.#level.number,
      isPractice: this.#level.isPractice,
      limitMs: this.#level.timeLimitMs,
      outcome,
      events: [...this.#events],
      livesUsed: this.livesUsed,
      failureReason: failed ? this.#failureReason : null,
      missedFact: failed ? this.#missedFact : null,
    });
  }

  /**
   * The events, by `event.type`: "start", "displayed" (at), "digit" (digit, at), "delete", "tick" (at), "pause",
   * "resume", "abort", and "inactive" when the player leaves the page. One that does not fit the state does nothing.
   */
  handle(event) {
    const state = this.#state;
    const isDue = event.type === "tick" && event.at >= state.endsAt;
    const pauses = event.type === "pause" || event.type === "inactive";

    switch (state.name) {
      case "ready":
        if (event.type === "start") this.#beginCountdown();
        else if (event.type === "abort") this.#abort();
        break;

      case "countdown":
        if (isDue) this.#afterCountdown();
        else if (pauses) this.#set("paused");
        else if (event.type === "abort") this.#abort();
        break;

      case "awaitingDisplay":
        if (event.type === "displayed") {
          const limit = this.#level.timeLimitMs;
          const deadline = limit === null ? null : event.at + microseconds(limit);
          this.#set("showingProblem", { problem: state.problem, displayedAt: event.at, deadline, typed: [] });
        } else if (pauses) {
          // Not seen yet, so it is shown first after the pause.
          this.#queue.pushFront(state.problem);
          this.#set("paused");
        } else if (event.type === "abort") this.#abort();
        break;

      case "showingProblem":
        if (event.type === "digit") this.#typeDigit(event.digit, event.at);
        else if (event.type === "delete") this.#set("showingProblem", { ...state, typed: state.typed.slice(0, -1) });
        else if (event.type === "tick") {
          if (this.#isLate(event.at)) this.#miss(state.problem, "timeOut");
        } else if (pauses) {
          this.#queue.reinsertLater(state.problem, "pause", this.#generator);
          this.#set("paused");
        } else if (event.type === "abort") this.#abort();
        break;

      case "showingCorrectAnswer":
        if (isDue) this.#pauseOrShowNext();
        else if (pauses) this.#set("paused");
        else if (event.type === "abort") this.#abort();
        break;

      case "betweenProblems":
        if (isDue) this.#showNext();
        else if (pauses) this.#set("paused");
        else if (event.type === "abort") this.#abort();
        break;

      case "showingWrongAnswer":
        if (isDue) this.#reveal(state.problem, "wrongAnswer", state.endsRound);
        else this.#leaveMiss(event, pauses);
        break;

      case "revealing":
        if (isDue) {
          if (state.endsRound) this.#set("failed");
          else {
            this.#queue.reinsertLater(state.problem, "miss", this.#generator);
            if (this.#level.isPractice) this.#beginCorrection(state.problem);
            else this.#showNext();
          }
        } else this.#leaveMiss(event, pauses);
        break;

      case "awaitingCorrection":
        if (event.type === "digit") this.#correct(event.digit);
        else if (event.type === "delete") this.#set("awaitingCorrection", { ...state, typed: state.typed.slice(0, -1) });
        else if (pauses) {
          this.#pausedCorrection = state.problem;
          this.#set("paused");
        } else if (event.type === "abort") this.#abort();
        break;

      case "paused":
        if (event.type === "resume") this.#beginCountdown();
        else if (event.type === "abort") this.#abort();
        break;

      default:
        break;
    }
  }

  #set(name, values = {}) {
    this.#state = Object.freeze({ ...values, name });
  }

  #after(ms) {
    return this.#now() + microseconds(ms);
  }

  /** Always three seconds, also after a pause, so the player can move a finger back to the keys. */
  #beginCountdown() {
    this.#set("countdown", { endsAt: this.#after(TUNING.countdownMs) });
  }

  #afterCountdown() {
    const reveal = this.#pausedReveal, correction = this.#pausedCorrection;
    if (reveal) {
      this.#pausedReveal = null;
      this.#reveal(reveal, "wrongAnswer", false);
    } else if (correction) {
      this.#pausedCorrection = null;
      this.#beginCorrection(correction);
    } else {
      this.#showNext();
    }
  }

  #showNext() {
    const problem = this.#queue.next();
    if (!problem) {
      this.#set("passed");
      return;
    }
    this.#displaySerial += 1;
    this.#set("awaitingDisplay", { problem });
  }

  #isLate(at) {
    return this.#state.deadline !== null && at >= this.#state.deadline;
  }

  #typeDigit(character, at) {
    const digit = digitValue(character);
    // A key pressed before the problem was drawn does not belong to it.
    if (digit === null || at < this.#state.displayedAt) return;
    const { problem, displayedAt } = this.#state;
    if (this.#isLate(at)) {
      this.#miss(problem, "timeOut");
      return;
    }
    const typed = [...this.#state.typed, digit];
    switch (judge(typed, problem.answer)) {
      case "pending":
        this.#set("showingProblem", { ...this.#state, typed });
        break;
      case "wrong":
        this.#miss(problem, "wrongAnswer", typed);
        break;
      case "correct":
        this.#events.push(Object.freeze({ fact: problem.fact, ms: Math.floor((at - displayedAt) / 1000) }));
        this.#showCorrectAnswer(problem);
        break;
    }
  }

  /** The answer, then an empty screen, then the next problem. The last answer goes straight to passed. */
  #showCorrectAnswer(problem) {
    if (this.#queue.isEmpty || this.#pacing.correctAnswerDisplayMs <= 0) this.#pauseOrShowNext();
    else this.#set("showingCorrectAnswer", { problem, endsAt: this.#after(this.#pacing.correctAnswerDisplayMs) });
  }

  #pauseOrShowNext() {
    if (this.#queue.isEmpty || this.#pacing.pauseBeforeNextProblemMs <= 0) this.#showNext();
    else this.#set("betweenProblems", { endsAt: this.#after(this.#pacing.pauseBeforeNextProblemMs) });
  }

  /** The life goes at once, so the player sees what the miss cost while the answer is shown. */
  #miss(problem, reason, typed = []) {
    this.#events.push(Object.freeze({ fact: problem.fact, reason }));
    const endsRound = this.#level.hasLives && this.#livesLeft === 0;
    if (endsRound) {
      this.#failureReason = reason;
      this.#missedFact = problem.fact;
    } else if (this.#level.hasLives) {
      this.#livesLeft -= 1;
    }
    if (reason !== "wrongAnswer" || this.#pacing.wrongAnswerDisplayMs <= 0) this.#reveal(problem, reason, endsRound);
    else {
      this.#set("showingWrongAnswer",
        { problem, typed, endsAt: this.#after(this.#pacing.wrongAnswerDisplayMs), endsRound });
    }
  }

  #reveal(problem, reason, endsRound) {
    this.#set("revealing", { problem, reason, endsAt: this.#after(this.#pacing.revealMs), endsRound });
  }

  /** Pausing, leaving or quitting while a miss is shown. The life is used either way, and the problem comes back. */
  #leaveMiss(event, pauses) {
    const { problem, endsRound } = this.#state;
    if (endsRound) {
      if (event.type === "inactive" || event.type === "abort") this.#set("failed");
    } else if (pauses) {
      if (this.#level.isPractice) this.#pausedReveal = problem;
      else this.#queue.reinsertLater(problem, "miss", this.#generator);
      this.#set("paused");
    } else if (event.type === "abort") this.#abort();
  }

  #beginCorrection(problem) {
    this.#set("awaitingCorrection", { problem, typed: [] });
  }

  #correct(character) {
    const digit = digitValue(character);
    if (digit === null) return;
    const { problem } = this.#state;
    const typed = [...this.#state.typed, digit];
    switch (judge(typed, problem.answer)) {
      case "pending":
        this.#set("awaitingCorrection", { problem, typed });
        break;
      case "wrong":
        this.#wrongCorrections += 1;
        this.#beginCorrection(problem);
        break;
      case "correct":
        this.#showCorrectAnswer(problem);
        break;
    }
  }

  /** Quitting after a used life fails the round, so the miss is saved. Otherwise the round is not saved at all. */
  #abort() {
    if (this.livesUsed === 0) {
      this.#set("aborted");
      return;
    }
    this.#failureReason = "quit";
    this.#missedFact = null;
    this.#set("failed");
  }
}
