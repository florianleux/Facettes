import { test } from "vitest";
import assert from "node:assert/strict";
import { catalogProblems } from "./catalog.js";

const painting = (id, title, author) => ({
  id,
  title,
  author,
  popularity: 5,
  imageUrl: `/paintings/${id}.webp`,
  source: `https://commons.wikimedia.org/wiki/File:${id}.jpg`,
});
const allImagesExist = () => true;

test("a clean catalog has no problem", () => {
  const catalog = [painting(1, "Le Baiser", "Gustav Klimt"), painting(2, "Olympia", "Édouard Manet")];

  assert.deepEqual(catalogProblems(catalog, allImagesExist), []);
});

test("two paintings with the same title, accents and case aside, are reported", () => {
  const catalog = [painting(1, "Le déjeuner", "Claude Monet"), painting(2, "Le Déjeuner", "François Boucher")];

  assert.deepEqual(catalogProblems(catalog, allImagesExist), [
    "2 Le Déjeuner: same title as 1 Le déjeuner",
  ]);
});

test("one painter spelled two ways is reported", () => {
  const catalog = [painting(1, "Le Baiser", "Jan van Eyck"), painting(2, "Olympia", "Jan Van-Eyck")];

  assert.deepEqual(catalogProblems(catalog, allImagesExist), [
    "2 Olympia: painter spelled Jan Van-Eyck, elsewhere Jan van Eyck",
  ]);
});

test("a missing image or Commons source is still reported", () => {
  const catalog = [{ ...painting(1, "Le Baiser", "Gustav Klimt"), source: "" }];

  assert.deepEqual(catalogProblems(catalog, () => false), [
    "1 Le Baiser: missing file public/paintings/1.webp",
    "1 Le Baiser: no Commons source",
  ]);
});

test("a painting without title, painter or popularity is reported, not a crash", () => {
  const catalog = [{ ...painting(1, "", ""), popularity: undefined }];

  assert.deepEqual(catalogProblems(catalog, allImagesExist), [
    "1 : no popularity",
    "1 : no title",
    "1 : no painter",
  ]);
});

test("painters written outside the Latin alphabet stay distinct", () => {
  const catalog = [painting(1, "Le Baiser", "葛飾北斎"), painting(2, "Olympia", "歌川広重")];

  assert.deepEqual(catalogProblems(catalog, allImagesExist), []);
});

test("titles differing only by punctuation are the same title", () => {
  const catalog = [painting(1, "Le Déjeuner sur l'herbe", "Édouard Manet"), painting(2, "Le déjeuner sur l’herbe.", "Claude Monet")];

  assert.deepEqual(catalogProblems(catalog, allImagesExist), [
    "2 Le déjeuner sur l’herbe.: same title as 1 Le Déjeuner sur l'herbe",
  ]);
});
