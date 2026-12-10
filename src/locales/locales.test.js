import { test } from "vitest";
import assert from "node:assert/strict";
import app from "../i18n.js";

// The app's own vue-i18n, not a lookalike: its plural syntax is what breaks.
const i18n = app.global;

const endSentence = (locale, score) => {
  i18n.locale.value = locale;
  // Same call as GameEnd.vue.
  return i18n.t("GAME_END.SCORE", { score, points: i18n.t("POINTS", score) });
};

test("the end sentence agrees with the score in French", () => {
  assert.equal(endSentence("fr", 0), "Votre score est de 0 point !");
  assert.equal(endSentence("fr", 1), "Votre score est de 1 point !");
  assert.equal(endSentence("fr", 12), "Votre score est de 12 points !");
});

test("the end sentence agrees with the score in English", () => {
  assert.equal(endSentence("en", 0), "Your score is 0 points!");
  assert.equal(endSentence("en", 1), "Your score is 1 point!");
  assert.equal(endSentence("en", 12), "Your score is 12 points!");
});
