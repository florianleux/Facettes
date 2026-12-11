import { shuffle } from "./paintingPool.js";

/**
 * Normalizes a string for comparison by removing accents and converting to lowercase
 * @param {string} str - The string to normalize
 * @returns {string} - The normalized string
 */
export function normalizeString(str) {
  return str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

// Marks a hidden letter in a title hint.
export const HIDDEN_LETTER = "_";

/**
 * Letters and digits are hidden in a title hint; spaces and punctuation are not.
 * @param {string} char - One character
 * @returns {boolean}
 */
export function isLetter(char) {
  return /[\p{L}\p{N}]/u.test(char);
}

// One array cell per letter, an accented one included.
function titleChars(title) {
  return Array.from(title.normalize("NFC"));
}

/**
 * The order in which a title's letters are revealed, drawn at random once per round.
 * @param {string} title
 * @returns {Array<number>} - Indexes of the letters, shuffled
 */
export function letterRevealOrder(title) {
  return shuffle(
    titleChars(title).flatMap((char, index) => (isLetter(char) ? [index] : []))
  );
}

/**
 * The title with its letters hidden, except the first ones of the reveal order.
 * @param {string} title
 * @param {Array<number>} order - From letterRevealOrder(title)
 * @param {number} ratio - Share of the letters to reveal, from 0 to 1
 * @returns {string}
 */
export function titleHint(title, order, ratio) {
  const revealed = new Set(order.slice(0, Math.floor(ratio * order.length)));
  return titleChars(title)
    .map((char, index) =>
      isLetter(char) && !revealed.has(index) ? HIDDEN_LETTER : char
    )
    .join("");
}

/**
 * Dice coefficient on character bigrams, whitespace ignored (same result as
 * string-similarity's compareTwoStrings, which this replaces).
 * @param {string} first
 * @param {string} second
 * @returns {number} - 1 for identical strings, 0 when no bigram is shared
 */
export function compareTwoStrings(first, second) {
  first = first.replace(/\s+/g, "");
  second = second.replace(/\s+/g, "");

  if (first === second) return 1;
  if (first.length < 2 || second.length < 2) return 0;

  const firstBigrams = new Map();
  for (let i = 0; i < first.length - 1; i++) {
    const bigram = first.substring(i, i + 2);
    firstBigrams.set(bigram, (firstBigrams.get(bigram) || 0) + 1);
  }

  let intersectionSize = 0;
  for (let i = 0; i < second.length - 1; i++) {
    const bigram = second.substring(i, i + 2);
    const count = firstBigrams.get(bigram) || 0;
    if (count > 0) {
      firstBigrams.set(bigram, count - 1);
      intersectionSize++;
    }
  }

  return (2 * intersectionSize) / (first.length + second.length - 2);
}
