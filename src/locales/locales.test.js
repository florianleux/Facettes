import { test } from "vitest";
import assert from "node:assert/strict";
import app from "../i18n.js";
import fr from "./fr.json";
import en from "./en.json";
import { LANGUAGES } from "../utils/catalog.js";

// The app's own vue-i18n, not a lookalike: its plural syntax is what breaks.
const i18n = app.global;

const messageIn = (locale, key, values) => {
  i18n.locale.value = locale;
  return i18n.t(key, values);
};

// Same call as GameEnd.vue.
const endSentence = (locale, score) =>
  messageIn(locale, "GAME_END.SCORE", {
    score,
    max: 1000,
    points: messageIn(locale, "POINTS", score),
  });

test("the end sentence agrees with the score in French", () => {
  assert.equal(endSentence("fr", 0), "Ton score est de 0 point sur 1000 !");
  assert.equal(endSentence("fr", 1), "Ton score est de 1 point sur 1000 !");
  assert.equal(endSentence("fr", 12), "Ton score est de 12 points sur 1000 !");
});

test("the end sentence agrees with the score in English", () => {
  assert.equal(endSentence("en", 0), "Your score is 0 points out of 1000!");
  assert.equal(endSentence("en", 1), "Your score is 1 point out of 1000!");
  assert.equal(endSentence("en", 12), "Your score is 12 points out of 1000!");
});

test("the painter message names the painter, apostrophes included", () => {
  // Same call as Game.vue.
  const painterMessage = (locale) =>
    messageIn(locale, "VALIDATION.PAINTER", { painter: "Claude Monet" });
  assert.equal(painterMessage("fr"), "C'est bien Claude Monet ! Et le titre ?");
  assert.equal(painterMessage("en"), "Yes, it's Claude Monet! And the title?");
});

// Every key path of a messages object, e.g. "GAME.NEXT".
const keyPaths = (messages, prefix = "") =>
  Object.entries(messages).flatMap(([key, value]) =>
    typeof value === "object"
      ? keyPaths(value, `${prefix}${key}.`)
      : [`${prefix}${key}`]
  );

test("fact sheets cover every language of the interface", () => {
  assert.deepEqual(Object.keys(i18n.messages.value).sort(), [...LANGUAGES].sort());
});

test("French and English have the same labels", () => {
  assert.deepEqual(keyPaths(fr).sort(), keyPaths(en).sort());
});

// Words written straight in a template, outside {{ }}: they would not be translated.
// "Facettes", the game's name, is the same in every language.
// Same for the text of static attributes people read: alt, title, aria-label, placeholder.
const untranslatedText = (source) =>
  source
    .match(/<template>([\s\S]*)<\/template>/)[1]
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/\s(?:alt|title|aria-label|placeholder)=(["'])(.*?)\1/g, ">$2<")
    .replace(/<(?:"[^"]*"|'[^']*'|[^>"'])*>/g, "") // tags, quoted ">" included
    .replace(/{{[\s\S]*?}}/g, "")
    .replace(/Facettes/g, "")
    .match(/\p{L}+/gu) ?? []; // punctuation such as "/" or "+" needs no translation

test("no screen has a label written outside the translations", () => {
  const screens = import.meta.glob("../**/*.vue", {
    query: "?raw",
    import: "default",
    eager: true,
  });
  assert.ok(Object.keys(screens).length > 0);
  for (const [file, source] of Object.entries(screens)) {
    assert.deepEqual(untranslatedText(source), [], file);
  }
});
