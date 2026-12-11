import { test } from "vitest";
import assert from "node:assert/strict";
import { catalogProblems, painterAndYear } from "./catalog.js";

const painting = (id, title, author) => ({
  id,
  title,
  author,
  popularity: 5,
  imageUrl: `/paintings/${id}.webp`,
  source: `https://commons.wikimedia.org/wiki/File:${id}.jpg`,
  wikidata: `Q${id}`,
  year: 1900,
  museum: { fr: "Musée d'Orsay", en: "Musée d'Orsay" },
  wikipedia: { fr: `https://fr.wikipedia.org/wiki/${id}`, en: `https://en.wikipedia.org/wiki/${id}` },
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

test("alternative titles must be a list of non-empty titles", () => {
  const catalog = [
    { ...painting(1, "La Joconde", "Léonard de Vinci"), alternativeTitles: ["Mona Lisa"] },
    { ...painting(2, "Le Cri", "Edvard Munch"), alternativeTitles: "The Scream" },
    { ...painting(3, "Le Baiser", "Gustav Klimt"), alternativeTitles: ["The Kiss", " ", 42] },
  ];

  assert.deepEqual(catalogProblems(catalog, allImagesExist), [
    "2 Le Cri: alternative titles are not a list of titles",
    "3 Le Baiser: alternative titles are not a list of titles",
  ]);
});

test("an alternative title that accepts another painting's title is reported", () => {
  const catalog = [
    { ...painting(1, "Le Déjeuner sur l'herbe", "Édouard Manet"), alternativeTitles: ["Le Bain"] },
    painting(2, "Le Bain turc", "Jean-Auguste-Dominique Ingres"),
  ];

  assert.deepEqual(catalogProblems(catalog, allImagesExist), [
    "1 Le Déjeuner sur l'herbe: alternative title Le Bain accepts 2 Le Bain turc",
  ]);
});

test("two paintings accepting the same alternative title are reported", () => {
  const catalog = [
    { ...painting(1, "La nuit étoilée", "Vincent van Gogh"), alternativeTitles: ["Starry Night"] },
    { ...painting(2, "Nuit étoilée sur le Rhône", "Vincent van Gogh"), alternativeTitles: ["Starry Night"] },
  ];

  assert.deepEqual(catalogProblems(catalog, allImagesExist), [
    "1 La nuit étoilée: alternative title Starry Night accepts 2 Nuit étoilée sur le Rhône",
    "2 Nuit étoilée sur le Rhône: alternative title Starry Night accepts 1 La nuit étoilée",
  ]);
});

test("a fact sheet may leave out what is not known, explicitly", () => {
  const catalog = [
    { ...painting(1, "Le Baiser", "Gustav Klimt"), wikidata: null, year: null, museum: null, wikipedia: { fr: null, en: null } },
    { ...painting(2, "Olympia", "Édouard Manet"), wikipedia: { fr: null, en: "https://en.wikipedia.org/wiki/Olympia_(Manet)" } },
  ];

  assert.deepEqual(catalogProblems(catalog, allImagesExist), []);
});

test("a fact sheet without its year, museum or Wikipedia links is reported", () => {
  const noSheet = painting(1, "Le Baiser", "Gustav Klimt");
  for (const key of ["wikidata", "year", "museum", "wikipedia"]) delete noSheet[key];
  const catalog = [
    noSheet,
    {
      ...painting(2, "Olympia", "Édouard Manet"),
      wikidata: "Olympia",
      year: "1863",
      museum: { fr: "Musée d'Orsay" },
      wikipedia: { fr: "https://en.wikipedia.org/wiki/Olympia", en: "Olympia" },
    },
    // An unknown museum is null; a known one has a name in every language.
    { ...painting(3, "Le Cri", "Edvard Munch"), museum: { fr: null, en: null } },
    { ...painting(4, "Le Bain turc", "Jean-Auguste-Dominique Ingres"), museum: { fr: null, en: "Louvre Museum" } },
  ];

  assert.deepEqual(catalogProblems(catalog, allImagesExist), [
    "1 Le Baiser: wikidata is neither an item id nor null",
    "1 Le Baiser: year is neither a year nor null",
    "1 Le Baiser: museum is not a name per language, nor null",
    "1 Le Baiser: wikipedia is not a link or null per language",
    "2 Olympia: wikidata is neither an item id nor null",
    "2 Olympia: year is neither a year nor null",
    "2 Olympia: museum is not a name per language, nor null",
    "2 Olympia: wikipedia is not a link or null per language",
    "3 Le Cri: museum is not a name per language, nor null",
    "4 Le Bain turc: museum is not a name per language, nor null",
  ]);
});

test("a painting's painter, then its year when known", () => {
  assert.equal(painterAndYear({ author: "Johannes Vermeer", year: 1665 }), "Johannes Vermeer, 1665");
  assert.equal(painterAndYear({ author: "Johannes Vermeer", year: null }), "Johannes Vermeer");
});
