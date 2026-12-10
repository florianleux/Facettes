import { test } from "vitest";
import assert from "node:assert/strict";
import { paintingList, DIFFICULTIES } from "./index.js";

// A difficulty plays the first `poolSize` paintings of paintingList.
const isMostPopular = (difficulty, size) => {
  const { poolSize } = DIFFICULTIES[difficulty];
  const popularity = (list) => list.map((painting) => painting.popularity);
  const inPool = popularity(paintingList.slice(0, poolSize));
  const outside = popularity(paintingList.slice(poolSize));

  assert.equal(inPool.length, size);
  assert.ok(Math.min(...inPool) >= Math.max(...outside));
};

test("easy plays the 40 most popular paintings, medium the 80", () => {
  isMostPopular("easy", 40);
  isMostPopular("medium", 80);
});

test("hard plays the whole catalog", () => {
  assert.equal(DIFFICULTIES.hard.poolSize, paintingList.length);
});
