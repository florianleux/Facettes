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

/**
 * Calculates a title hint by randomly replacing characters with underscores
 * @param {string} str - The original title
 * @param {number} probability - Probability of revealing each character (0-1)
 * @param {Array<string>} preservedChars - Characters that should never be hidden
 * @returns {string} - The title with characters replaced by underscores
 */
export function createTitleHint(
  str,
  probability = 0.35,
  preservedChars = [" ", ",", "!", ":", "'"]
) {
  return str
    .split("")
    .map((char) => {
      return Math.random() > probability && !preservedChars.includes(char)
        ? "_"
        : char;
    })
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
