import { test } from "vitest";
import assert from "node:assert/strict";
import {
  checkAnswer,
  judgeGuess,
  guessAfter,
  isTimerUrgent,
  roundPoints,
  roundScore,
  roundOutcome,
  maxScore,
  pixelSize,
  PIXELATION_STEPS,
  revealedRatio,
} from "./rules.js";
import { TITLE_HINT, PIXELATION } from "./constants.js";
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

test("a painting shown smaller (a phone) gets as many pixels across, and ends sharp", () => {
  const height = PIXELATION.REFERENCE_HEIGHT / 2;
  const sizes = [];
  for (let step = 0; step < PIXELATION_STEPS; step++) sizes.push(pixelSize(step, height));

  assert.deepEqual(sizes, [32, 16, 8, 4, 2, 1, 1]);
});

test("a painting shown larger keeps its pixels in proportion, and ends sharp", () => {
  const height = PIXELATION.REFERENCE_HEIGHT * 1.5;

  assert.equal(pixelSize(0, height), 96);
  assert.equal(pixelSize(PIXELATION_STEPS - 1, height), 1);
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

const joconde = {
  title: "La Joconde",
  alternativeTitles: ["Mona Lisa", "Portrait de Lisa Gherardini"],
  author: "Léonard de Vinci",
};

test("Enter on an empty field skips the round", () => {
  assert.equal(judgeGuess("", joconde), "SKIP");
  assert.equal(judgeGuess("   ", joconde), "SKIP");
  assert.equal(judgeGuess("la joconde", joconde), "SUCCESS");
  assert.equal(judgeGuess("radeau", joconde), "WRONG");
});

test("an alternative title is accepted like the official one", () => {
  assert.equal(judgeGuess("Mona Lisa", joconde), "SUCCESS");
  // Same tolerance: case, accents and small typos.
  assert.equal(judgeGuess("MONA LIZA", joconde), "SUCCESS");
  assert.equal(judgeGuess("portrait de", joconde), "CLOSE");
  // A painting without alternative titles still works.
  assert.equal(judgeGuess("olympia", { title: "Olympia", author: "Édouard Manet" }), "SUCCESS");
});

test("the painter's full name or last name is recognized", () => {
  assert.equal(judgeGuess("Léonard de Vinci", joconde), "PAINTER");
  assert.equal(judgeGuess("de vinci", joconde), "PAINTER");
  assert.equal(judgeGuess("vinci", joconde), "PAINTER");
  assert.equal(judgeGuess("leonard de vinchi", joconde), "PAINTER");
  const starryNight = { title: "La nuit étoilée", author: "Vincent van Gogh" };
  assert.equal(judgeGuess("Van Gogh", starryNight), "PAINTER");
  assert.equal(judgeGuess("gogh", starryNight), "PAINTER");
  assert.equal(judgeGuess("michel ange", { title: "La Création d'Adam", author: "Michel-Ange" }), "PAINTER");
  // The first name alone is not the painter.
  assert.equal(judgeGuess("vincent", starryNight), "WRONG");
  // Another painter is just wrong.
  assert.equal(judgeGuess("monet", starryNight), "WRONG");
});

test("each part of a hyphenated last name is the painter", () => {
  const painting = { title: "Au Moulin Rouge", author: "Henri de Toulouse-Lautrec" };
  assert.equal(judgeGuess("lautrec", painting), "PAINTER");
  assert.equal(judgeGuess("toulouse lautrec", painting), "PAINTER");
  // A one-word name is not split: "Ange" is not Michel-Ange.
  assert.equal(judgeGuess("ange", { title: "La Création d'Adam", author: "Michel-Ange" }), "WRONG");
});

test("an epithet after a comma is not a painter's name", () => {
  const painting = { title: "Le Bal", author: "Jean-Baptiste Charpentier, le Vieux" };
  assert.equal(judgeGuess("charpentier", painting), "PAINTER");
  assert.equal(judgeGuess("vieux", painting), "WRONG");
});

test("the title wins over the painter when both match", () => {
  const selfPortrait = { title: "Rembrandt", author: "Rembrandt" };
  assert.equal(judgeGuess("rembrandt", selfPortrait), "SUCCESS");
});

test("the guess is kept after 'almost', cleared after 'no' or the painter", () => {
  assert.equal(guessAfter("CLOSE", "la nuit"), "la nuit");
  assert.equal(guessAfter("WRONG", "radeau"), "");
  assert.equal(guessAfter("PAINTER", "van gogh"), "");
});

test("the title found scores its own points, never added to the painter's", () => {
  // Painter at 25 s left, then title at 20 s left: the title's points only.
  assert.equal(roundScore(20, 25), roundPoints(20));
  assert.equal(roundScore(20, null), roundPoints(20));
});

test("the painter alone scores half the points of the moment it was given", () => {
  // Painter given at 24 s left (80 points), then skip or time up.
  assert.equal(roundScore(null, 24), 40);
  // Rounded to a whole number of points.
  assert.equal(roundScore(null, 1), 2);
  // Nothing found, nothing scored.
  assert.equal(roundScore(null, null), 0);
});

test("a round found keeps the title's points and the time it took", () => {
  // Painter at 25 s left, title at 20 s left, in a 30 s round.
  assert.deepEqual(roundOutcome(30, 20, true, 25), {
    result: "FOUND",
    points: roundPoints(20),
    seconds: 10,
  });
});

test("a round with the painter alone keeps half the points and the painter's time", () => {
  // Painter at 24 s left, then skip at 15 s left or time up.
  const painterOnly = { result: "PAINTER", points: 40, seconds: 6 };
  assert.deepEqual(roundOutcome(30, 15, false, 24), painterOnly);
  assert.deepEqual(roundOutcome(30, 0, false, 24), painterOnly);
});

test("a round skipped or missed scores nothing", () => {
  assert.deepEqual(roundOutcome(30, 18, false, null), {
    result: "SKIPPED",
    points: 0,
    seconds: 12,
  });
  assert.deepEqual(roundOutcome(30, 0, false, null), {
    result: "MISSED",
    points: 0,
    seconds: 30,
  });
});

test("the best possible score is every round found at once", () => {
  assert.equal(maxScore({ rounds: 10, time: 30 }), 1000);
});

test("the timer is urgent only in the last 5 seconds", () => {
  assert.equal(isTimerUrgent(30), false);
  assert.equal(isTimerUrgent(6), false);
  assert.equal(isTimerUrgent(5), true);
  assert.equal(isTimerUrgent(1), true);
});
