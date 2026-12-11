import {
  SIMILARITY_THRESHOLDS,
  PIXELATION,
  SCORING,
  TITLE_HINT,
  TIMER,
} from "./constants.js";
import { normalizeString, compareTwoStrings } from "./stringHelpers.js";

// Case and accents aside: 1 for the same text, 0 for nothing in common.
const similarity = (guess, name) =>
  compareTwoStrings(normalizeString(guess), normalizeString(name));

/**
 * Judges a guess against a painting title.
 * @param {string} guess - What the player typed
 * @param {string} title - The painting title
 * @returns {"SUCCESS"|"CLOSE"|"WRONG"} - Also the VALIDATION message key
 */
export function checkAnswer(guess, title) {
  const score = similarity(guess, title);

  const successThreshold =
    title.length > SIMILARITY_THRESHOLDS.LONG_TITLE_LENGTH
      ? SIMILARITY_THRESHOLDS.PARTIAL_MATCH_ADJUSTMENT
      : SIMILARITY_THRESHOLDS.EXACT_MATCH;

  if (score > successThreshold) return "SUCCESS";
  if (
    score > SIMILARITY_THRESHOLDS.CLOSE_MATCH ||
    (normalizeString(title).includes(normalizeString(guess)) &&
      guess.length > SIMILARITY_THRESHOLDS.MINIMUM_GUESS_LENGTH)
  ) {
    return "CLOSE";
  }
  return "WRONG";
}

/**
 * The names a painter is known by: the full name, each last part of it
 * ("Vincent van Gogh", "van Gogh", "Gogh") and each part of a hyphenated last
 * name ("Toulouse", "Lautrec"), except for a one-word name ("Michel-Ange").
 * An epithet after a comma ("Jean-Baptiste Charpentier, le Vieux") is left out.
 * ponytail: a family name in the middle ("Girodet" in "Anne-Louis Girodet de
 * Roussy-Trioson") is not recognized; add a painter-names field to the catalog
 * if players miss it.
 * @param {string} author
 * @returns {Array<string>}
 */
function painterNames(author) {
  const words = author.split(",")[0].trim().split(/\s+/);
  const lastNameParts = words.length > 1 ? words.at(-1).split("-") : [];
  return [
    ...words.map((_, index) => words.slice(index).join(" ")),
    ...lastNameParts,
  ];
}

function isPainter(guess, author) {
  return painterNames(author).some(
    (name) => similarity(guess, name) > SIMILARITY_THRESHOLDS.EXACT_MATCH
  );
}

/**
 * What a press on Enter does: an empty field skips the round. The official
 * title and the alternative ones are judged alike; the painter's name comes
 * after a right title but before an "almost".
 * @param {string} guess - What the player typed
 * @param {{title: string, alternativeTitles?: Array<string>, author: string}} painting
 * @returns {"SKIP"|"SUCCESS"|"PAINTER"|"CLOSE"|"WRONG"}
 */
export function judgeGuess(guess, { title, alternativeTitles = [], author }) {
  if (guess.trim() === "") return "SKIP";
  const verdicts = [title, ...alternativeTitles].map((name) =>
    checkAnswer(guess, name)
  );
  if (verdicts.includes("SUCCESS")) return "SUCCESS";
  if (isPainter(guess, author)) return "PAINTER";
  return verdicts.includes("CLOSE") ? "CLOSE" : "WRONG";
}

/**
 * What stays in the field after a guess: kept after "almost" (the player fixes
 * it) and a success, cleared otherwise (after the painter, the title is next).
 * @param {"SUCCESS"|"PAINTER"|"CLOSE"|"WRONG"} verdict
 * @param {string} guess - What the player typed
 * @returns {string}
 */
export function guessAfter(verdict, guess) {
  return verdict === "CLOSE" || verdict === "SUCCESS" ? guess : "";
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

/**
 * Points of a round: the title's points when it was found, else a share of the
 * points of the moment the painter was given, else none. Never both.
 * @param {number|null} titleSecondsLeft - Seconds left when the title was found
 * @param {number|null} painterSecondsLeft - Seconds left when the painter was first given
 * @returns {number}
 */
export function roundScore(titleSecondsLeft, painterSecondsLeft) {
  if (titleSecondsLeft !== null) return roundPoints(titleSecondsLeft);
  if (painterSecondsLeft !== null) {
    return Math.round(roundPoints(painterSecondsLeft) * SCORING.PAINTER_SHARE);
  }
  return 0;
}

/**
 * How a round ended, for the end screen: its result, its points and the
 * seconds the answer took (the painter's, for the painter alone; the whole
 * round time, when it is up).
 * @param {number} time - The round time, in seconds
 * @param {number} secondsLeft - Seconds left when the round ended: 0 when time is up
 * @param {boolean} titleFound
 * @param {number|null} painterSecondsLeft - Seconds left when the painter was first given
 * @returns {{result: "FOUND"|"PAINTER"|"SKIPPED"|"MISSED", points: number, seconds: number}}
 */
export function roundOutcome(time, secondsLeft, titleFound, painterSecondsLeft) {
  const painterOnly = !titleFound && painterSecondsLeft !== null;
  const result = titleFound
    ? "FOUND"
    : painterOnly
      ? "PAINTER"
      : secondsLeft === 0
        ? "MISSED"
        : "SKIPPED";
  return {
    result,
    points: roundScore(titleFound ? secondsLeft : null, painterSecondsLeft),
    seconds: time - (painterOnly ? painterSecondsLeft : secondsLeft),
  };
}

/**
 * The best score a difficulty allows: every title found at once.
 * @param {{rounds: number, time: number}} settings - A difficulty
 * @returns {number}
 */
export function maxScore({ rounds, time }) {
  return rounds * roundPoints(time);
}

// One step per pixel size, from PIXELATION.START_SIZE down to 1 px.
export const PIXELATION_STEPS = Math.log2(PIXELATION.START_SIZE) + 1;

/**
 * Size of a "pixel" at a step: it halves at each step, in proportion to the
 * painting's display height, never below 1 px. The last step is sharp.
 * @param {number} step - From 0 to PIXELATION_STEPS - 1
 * @param {number} [height] - Display height of the painting, in pixels
 * @returns {number} - In display pixels
 */
export function pixelSize(step, height = PIXELATION.REFERENCE_HEIGHT) {
  if (step >= PIXELATION_STEPS - 1) return 1;
  const size = PIXELATION.START_SIZE / 2 ** step;
  return Math.max(1, (size * height) / PIXELATION.REFERENCE_HEIGHT);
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
