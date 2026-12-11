// The best score of each difficulty, kept by the browser between visits.
// The browser may refuse its storage (blocked cookies...): no record then.

const key = (difficulty) => `facettes.record.${difficulty}`;

/**
 * @param {string} difficulty - A key of DIFFICULTIES
 * @returns {number} - 0 when there is none
 */
export function bestScore(difficulty) {
  try {
    return Number(localStorage.getItem(key(difficulty))) || 0;
  } catch {
    return 0;
  }
}

/**
 * @param {string} difficulty - A key of DIFFICULTIES
 * @param {number} score
 */
export function saveRecord(difficulty, score) {
  try {
    localStorage.setItem(key(difficulty), String(score));
  } catch {
    // Not kept: the record shows for this game only.
  }
}
