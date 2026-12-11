import { test } from "vitest";
import assert from "node:assert/strict";
import {
  checkAnswer,
  judgeGuess,
  guessAfter,
  isTimerUrgent,
  roundPoints,
  pixelSize,
  PIXELATION_STEPS,
  revealedRatio,
} from "./rules.js";
import { TITLE_HINT } from "./constants.js";
import {
  normalizeString,
  compareTwoStrings,
  titleHint,
  letterRevealOrder,
} from "./stringHelpers.js";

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

test("each second left is worth the same points, up to 100 for 30 s", () => {
  const points = [];
  for (let secondsLeft = 30; secondsLeft >= 1; secondsLeft--) {
    points.push(roundPoints(secondsLeft));
  }

  assert.equal(points[0], 100);
  assert.equal(roundPoints(15), 50);
  // Rounding makes each second worth 3 or 4 points, never more, never less.
  for (let i = 1; i < points.length; i++) {
    assert.ok([3, 4].includes(points[i - 1] - points[i]));
  }
});

test("an answer in the last second still scores", () => {
  assert.equal(roundPoints(1), 3);
});

test("the pixel size halves at each step, from 64 px to sharp (1 px)", () => {
  const sizes = [];
  for (let step = 0; step < PIXELATION_STEPS; step++) sizes.push(pixelSize(step));

  assert.deepEqual(sizes, [64, 32, 16, 8, 4, 2, 1]);
});

test("titles are compared without case, accents or spaces", () => {
  assert.equal(normalizeString("La Nuit Étoilée"), "la nuit etoilee");
  // Dice coefficient on bigrams: 2 × shared / total.
  assert.equal(compareTwoStrings("healed", "sealed"), 0.8);
  assert.equal(compareTwoStrings("la joconde", "lajoconde"), 1);
  assert.equal(compareTwoStrings("a", "b"), 0);
});

test("no letter of the title shows when the painting appears", () => {
  const title = "La Résistance de la mémoire";
  const hint = titleHint(title, letterRevealOrder(title), revealedRatio(0));
  assert.equal(hint, "__ __________ __ __ _______");
});

test("no letter shows in the first seconds, about a third at mid-round", () => {
  assert.equal(revealedRatio(TITLE_HINT.HIDDEN_UNTIL), 0);
  assert.ok(Math.abs(revealedRatio(0.5) - 1 / 3) < 0.01);
});

test("at the end of the round, the set share of letters is revealed", () => {
  const title = "abcdefghij klmnopqrst"; // 20 letters
  const hint = titleHint(title, letterRevealOrder(title), revealedRatio(1));
  const revealedLetters = hint.replace(/[_ ]/g, "").length;
  // Within one letter of the set share.
  assert.ok(Math.abs(revealedLetters / 20 - TITLE_HINT.REVEALED_AT_END) < 1 / 20);
  assert.equal(revealedRatio(2), TITLE_HINT.REVEALED_AT_END);
});

test("Enter on an empty field skips the round", () => {
  assert.equal(judgeGuess("", "La Joconde"), "SKIP");
  assert.equal(judgeGuess("   ", "La Joconde"), "SKIP");
  assert.equal(judgeGuess("la joconde", "La Joconde"), "SUCCESS");
  assert.equal(judgeGuess("radeau", "La Joconde"), "WRONG");
});

test("the guess is kept after 'almost' and cleared after 'no'", () => {
  assert.equal(guessAfter("CLOSE", "la nuit"), "la nuit");
  assert.equal(guessAfter("WRONG", "radeau"), "");
});

test("the timer is urgent only in the last 5 seconds", () => {
  assert.equal(isTimerUrgent(30), false);
  assert.equal(isTimerUrgent(6), false);
  assert.equal(isTimerUrgent(5), true);
  assert.equal(isTimerUrgent(1), true);
});
