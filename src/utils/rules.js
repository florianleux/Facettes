import {
  SIMILARITY_THRESHOLDS,
  PIXELATION,
  SCORING,
  TITLE_HINT,
  TIMER,
} from "./constants.js";
import { normalizeString, compareTwoStrings } from "./stringHelpers.js";

/**
 * Judges a guess against a painting title.
 * @param {string} guess - What the player typed
 * @param {string} title - The painting title
 * @returns {"SUCCESS"|"CLOSE"|"WRONG"} - Also the VALIDATION message key
 */
export function checkAnswer(guess, title) {
  const normalizedGuess = normalizeString(guess);
  const normalizedTitle = normalizeString(title);
  const score = compareTwoStrings(normalizedGuess, normalizedTitle);

  const successThreshold =
    title.length > SIMILARITY_THRESHOLDS.LONG_TITLE_LENGTH
      ? SIMILARITY_THRESHOLDS.PARTIAL_MATCH_ADJUSTMENT
      : SIMILARITY_THRESHOLDS.EXACT_MATCH;

  if (score > successThreshold) return "SUCCESS";
  if (
    score > SIMILARITY_THRESHOLDS.CLOSE_MATCH ||
    (normalizedTitle.includes(normalizedGuess) &&
      guess.length > SIMILARITY_THRESHOLDS.MINIMUM_GUESS_LENGTH)
  ) {
    return "CLOSE";
  }
  return "WRONG";
}

/**
 * What a press on Enter does: an empty field skips the round.
 * @param {string} guess - What the player typed
 * @param {string} title - The painting title
 * @returns {"SKIP"|"SUCCESS"|"CLOSE"|"WRONG"}
 */
export function judgeGuess(guess, title) {
  return guess.trim() === "" ? "SKIP" : checkAnswer(guess, title);
}

/**
 * What stays in the field after a guess: cleared after "no", kept otherwise
 * (after "almost", the player fixes it).
 * @param {"SUCCESS"|"CLOSE"|"WRONG"} verdict
 * @param {string} guess - What the player typed
 * @returns {string}
 */
export function guessAfter(verdict, guess) {
  return verdict === "WRONG" ? "" : guess;
}

/**
 * The timer beats and changes color only in the last seconds.
 * @param {number} secondsLeft - Seconds left on the clock
 * @returns {boolean}
 */
export function isTimerUrgent(secondsLeft) {
  return secondsLeft <= TIMER.URGENT_SECONDS;
}

/**
 * Points for a right answer: the same for each second left.
 * @param {number} secondsLeft - Seconds left on the clock, from 1 to the round time
 * @returns {number}
 */
export function roundPoints(secondsLeft) {
  return Math.round(secondsLeft * SCORING.POINTS_PER_SECOND);
}

// One step per pixel size, from PIXELATION.START_SIZE down to 1 px.
export const PIXELATION_STEPS = Math.log2(PIXELATION.START_SIZE) + 1;

/**
 * Size of a "pixel" at a step: it halves at each step, down to 1 px.
 * @param {number} step - From 0 to PIXELATION_STEPS - 1
 * @returns {number} - In display pixels
 */
export function pixelSize(step) {
  return PIXELATION.START_SIZE / 2 ** step;
}

/**
 * Share of the title's letters to reveal: none at first, then more and more,
 * up to TITLE_HINT.REVEALED_AT_END when time is up.
 * @param {number} elapsed - Share of the round elapsed, from 0 to 1
 * @returns {number}
 */
export function revealedRatio(elapsed) {
  const progress =
    (elapsed - TITLE_HINT.HIDDEN_UNTIL) / (1 - TITLE_HINT.HIDDEN_UNTIL);
  return TITLE_HINT.REVEALED_AT_END * Math.min(Math.max(progress, 0), 1);
}
