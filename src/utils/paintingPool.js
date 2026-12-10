/**
 * Shuffles the painting indexes of a difficulty once, at the start of a game
 * (Fisher-Yates). The pool never exceeds the catalog.
 * @param {number} catalogLength - Number of paintings in the catalog
 * @param {number} poolSize - Size of the difficulty pool
 * @param {function} random - Returns a number in [0, 1)
 * @returns {Array<number>} - Shuffled painting indexes
 */
export function createPool(catalogLength, poolSize, random = Math.random) {
  const pool = Array.from(
    { length: Math.min(poolSize, catalogLength) },
    (_, index) => index
  );

  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  return pool;
}

/**
 * Takes paintings from the front of the pool until one image loads.
 * A painting whose image fails is skipped and never comes back.
 * @param {Array<number>} pool - Shuffled painting indexes, consumed in place
 * @param {function} tryLoad - Loads the image of an index, rejects on error
 * @returns {Promise<{index: number, image: *}|null>} - null once the pool is empty
 */
export function loadNextPainting(pool, tryLoad) {
  if (pool.length === 0) return Promise.resolve(null);

  const index = pool.shift();
  return tryLoad(index).then(
    (image) => ({ index, image }),
    () => loadNextPainting(pool, tryLoad)
  );
}

/**
 * Most popular paintings first, ties broken by id, so difficulty pools never
 * depend on the catalog file order. Returns a new array.
 * @param {Array<{id: number, popularity: number}>} paintings
 * @returns {Array<Object>}
 */
export function rankByPopularity(paintings) {
  return [...paintings].sort(
    (a, b) => b.popularity - a.popularity || a.id - b.id
  );
}
