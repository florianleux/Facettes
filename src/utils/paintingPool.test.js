import { test } from "vitest";
import assert from "node:assert/strict";
import { createPool, loadNextPainting, rankByPopularity } from "./paintingPool.js";

const sorted = (list) => [...list].sort((a, b) => a - b);

test("the pool holds each index of the difficulty once, in shuffled order", () => {
  const pool = createPool(10, 5);

  assert.deepEqual(sorted(pool), [0, 1, 2, 3, 4]);
});

test("a pool larger than the catalog covers exactly the catalog", () => {
  const pool = createPool(220, 230);

  assert.equal(pool.length, 220);
  assert.equal(new Set(pool).size, 220);
  assert.ok(pool.every((index) => index >= 0 && index < 220));
});

test("the shuffle is Fisher-Yates", () => {
  // With random() always 0, each step swaps the last unshuffled slot with slot 0.
  assert.deepEqual(
    createPool(5, 5, () => 0),
    [1, 2, 3, 4, 0]
  );
});

const loader = (failing) => (index) =>
  failing.includes(index)
    ? Promise.reject(new Error(`image ${index} failed`))
    : Promise.resolve(`image ${index}`);

test("a round takes the next painting whose image loads, skipping errors", async () => {
  const pool = [3, 7, 1, 4];

  const next = await loadNextPainting(pool, loader([3, 7]));

  assert.deepEqual(next, { index: 1, image: "image 1" });
  assert.deepEqual(pool, [4]);
});

test("no painting comes back twice in a game", async () => {
  const pool = createPool(6, 6);
  const shown = [];

  let next = await loadNextPainting(pool, loader([2]));
  while (next) {
    shown.push(next.index);
    next = await loadNextPainting(pool, loader([2]));
  }

  assert.deepEqual(sorted(shown), [0, 1, 3, 4, 5]);
});

test("the game ends cleanly when every remaining image fails", async () => {
  const pool = [0, 1, 2];

  assert.equal(await loadNextPainting(pool, loader([0, 1, 2])), null);
  assert.deepEqual(pool, []);
});

test("paintings are ranked by popularity, ties by id, whatever the input order", () => {
  const catalog = [
    { id: 3, popularity: 4 },
    { id: 1, popularity: 6 },
    { id: 4, popularity: 5 },
    { id: 2, popularity: 5 },
  ];

  const ids = (list) => list.map(({ id }) => id);
  assert.deepEqual(ids(rankByPopularity(catalog)), [1, 2, 4, 3]);
  assert.deepEqual(ids(rankByPopularity([...catalog].reverse())), [1, 2, 4, 3]);
  assert.deepEqual(ids(catalog), [3, 1, 4, 2]);
});
