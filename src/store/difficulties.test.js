import { test } from "vitest";
import assert from "node:assert/strict";
import { paintingList, DIFFICULTIES } from "./index.js";
import { judgeGuess } from "../utils/rules.js";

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

test("the Easy pool accepts the usual titles of its paintings", () => {
  const easyPool = paintingList.slice(0, DIFFICULTIES.easy.poolSize);
  const accepted = (guess) =>
    easyPool.some((painting) => judgeGuess(guess, painting) === "SUCCESS");

  for (const usualTitle of [
    "La Grande Jatte",
    "The Starry Night",
    "Le Sacre de Napoléon",
    "Las Meninas",
    "L'Escarpolette",
  ]) {
    assert.ok(accepted(usualTitle), usualTitle);
  }
  // Only these have no other usual title.
  const withoutAlternatives = easyPool
    .filter((painting) => !painting.alternativeTitles)
    .map((painting) => painting.title);
  assert.deepEqual(withoutAlternatives.sort(), ["American Gothic", "Olympia"]);
});

test("every difficulty plays 10 rounds", () => {
  for (const settings of Object.values(DIFFICULTIES)) {
    assert.equal(settings.rounds, 10);
  }
});
