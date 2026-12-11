import { test } from "vitest";
import assert from "node:assert/strict";
import { titleHint, letterRevealOrder } from "./stringHelpers.js";

test("with nothing revealed, the hint shows only the shape of the title", () => {
  const title = "L'Été, à Saint-Lazare (1877)";
  assert.equal(
    titleHint(title, letterRevealOrder(title), 0),
    "_'___, _ _____-______ (____)"
  );
});

test("letters, accented ones included, are revealed in the given order", () => {
  // É t é ␣ à: the letters are at indexes 0, 1, 2 and 4.
  const order = [2, 0, 4, 1];
  assert.equal(titleHint("Été à", order, 0.5), "É_é _");
  assert.equal(titleHint("Été à", order, 1), "Été à");
});

test("the reveal order holds every letter of the title once", () => {
  const order = letterRevealOrder("L'Été, 1877");
  assert.deepEqual([...order].sort((a, b) => a - b), [0, 2, 3, 4, 7, 8, 9, 10]);
});

test("an accent typed as a separate mark is hidden with its letter", () => {
  const title = "Été"; // "Été", decomposed
  assert.equal(titleHint(title, letterRevealOrder(title), 0), "___");
});
