import {
  SIMILARITY_THRESHOLDS,
  IMAGE_RENDERING,
  TITLE_HINT,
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
 * Points for a right answer: the blurrier the painting, the more points.
 * @param {number} percent - Current sharpness, from 0.01 to 1
 * @returns {number}
 */
export function roundPoints(percent) {
  return Math.floor(1 / percent / 5) + 1;
}

/**
 * Next sharpness step: +1% up to 10%, then +10%, then fully sharp past 80%.
 * @param {number} percent - Current sharpness
 * @returns {number}
 */
export function nextPercent(percent) {
  if (percent > IMAGE_RENDERING.MAX_RENDER_PERCENT) {
    return IMAGE_RENDERING.FINAL_PERCENT;
  }
  return (
    percent +
    (percent > IMAGE_RENDERING.THRESHOLD
      ? IMAGE_RENDERING.LARGE_INCREMENT
      : IMAGE_RENDERING.SMALL_INCREMENT)
  );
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
