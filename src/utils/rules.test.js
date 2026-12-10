import { test } from "vitest";
import assert from "node:assert/strict";
import { checkAnswer, roundPoints, nextPercent } from "./rules.js";
import { IMAGE_RENDERING } from "./constants.js";
import { normalizeString, compareTwoStrings } from "./stringHelpers.js";

test("an exact title is a success, whatever the case and accents", () => {
  assert.equal(checkAnswer("la joconde", "La Joconde"), "SUCCESS");
  assert.equal(checkAnswer("LA NUIT ETOILEE", "La Nuit étoilée"), "SUCCESS");
});

test("a small typo is still a success", () => {
  assert.equal(checkAnswer("la jocconde", "La Joconde"), "SUCCESS");
});

test("a close guess is 'almost', not a success", () => {
  // Dice 10/17 ≈ 0.59: above the 0.5 'almost' threshold, below the 0.7 success one.
  assert.equal(checkAnswer("la nuit", "La Nuit étoilée"), "CLOSE");
});

test("a part of the title longer than 5 characters is 'almost'", () => {
  // Dice is exactly 0.5 (not above it): only the 'part of the title' rule applies.
  assert.equal(checkAnswer("nuit e", "La Nuit étoilée"), "CLOSE");
  // 5 characters or less is not enough.
  assert.equal(checkAnswer("nuit", "La Nuit étoilée"), "WRONG");
});

test("an unrelated or empty guess is wrong", () => {
  assert.equal(checkAnswer("le cri", "La Joconde"), "WRONG");
  assert.equal(checkAnswer("", "La Joconde"), "WRONG");
});

test("a title over 30 characters accepts a looser match", () => {
  const shortTitle = "abcdefghijklmnopqrstuvwxyz0123"; // 30 characters
  const longTitle = shortTitle + "4"; // 31 characters
  const guess = shortTitle.slice(0, 15);

  // Dice 28/43 ≈ 0.65 against the short title: below 0.7.
  assert.equal(checkAnswer(guess, shortTitle), "CLOSE");
  // Dice 28/44 ≈ 0.64 against the long title: above its 0.6 threshold.
  assert.equal(checkAnswer(guess, longTitle), "SUCCESS");
});

test("points shrink as the painting gets sharper", () => {
  const points = [];
  let percent = IMAGE_RENDERING.INITIAL_PERCENT;
  for (let step = 0; step < 13; step++) {
    points.push(roundPoints(percent));
    percent = nextPercent(percent);
  }

  assert.deepEqual(points, [21, 11, 7, 6, 5, 4, 3, 3, 3, 3, 2, 1, 1]);
});

test("the painting goes from 1% to fully sharp", () => {
  const steps = [];
  let percent = IMAGE_RENDERING.INITIAL_PERCENT;
  while (percent < 1) {
    percent = nextPercent(percent);
    steps.push(Math.round(percent * 100));
  }

  assert.deepEqual(
    steps,
    [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 21, 31, 41, 51, 61, 71, 81, 100]
  );
  assert.equal(roundPoints(1), 1);
});

test("titles are compared without case, accents or spaces", () => {
  assert.equal(normalizeString("La Nuit Étoilée"), "la nuit etoilee");
  // Dice coefficient on bigrams: 2 × shared / total.
  assert.equal(compareTwoStrings("healed", "sealed"), 0.8);
  assert.equal(compareTwoStrings("la joconde", "lajoconde"), 1);
  assert.equal(compareTwoStrings("a", "b"), 0);
});
