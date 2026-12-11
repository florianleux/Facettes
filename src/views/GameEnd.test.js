import { test, beforeEach, afterEach, vi } from "vitest";
import { nextTick } from "vue";
import assert from "node:assert/strict";
import { createRouter, createMemoryHistory } from "vue-router";
import { routes } from "../router/index.js";
import { state, setDifficulty, addGameHistory, scoreRound } from "../store/index.js";
import i18n from "../i18n.js";
import GameEnd from "./GameEnd.vue";
import { createTestApp, textOf, findAll, fakeStorage } from "./testRenderer.js";

// The browser's storage: it outlives the screen, as across a page reload.
let storage;
beforeEach(() => vi.stubGlobal("localStorage", (storage = fakeStorage())));

const mounted = [];
afterEach(() => mounted.splice(0).forEach((app) => app.unmount()));

const painting = (id) => ({
  id,
  title: `Tableau ${id}`,
  author: "Johannes Vermeer",
  imageUrl: `/${id}.jpg`,
  year: 1665,
  museum: { fr: "Musée Mauritshuis", en: "Mauritshuis Museum" },
  wikipedia: { fr: `https://fr.wikipedia.org/wiki/Tableau_${id}`, en: `https://en.wikipedia.org/wiki/Painting_${id}` },
});

// A Medium game of 4 rounds, one of each result: 90 + 40 + 0 + 0 points.
const playGame = () => {
  setDifficulty("medium");
  const outcomes = [
    { result: "FOUND", points: 90, seconds: 3 },
    { result: "PAINTER", points: 40, seconds: 6 },
    { result: "SKIPPED", points: 0, seconds: 12 },
    { result: "MISSED", points: 0, seconds: 30 },
  ];
  outcomes.forEach((outcome, roundIndex) => {
    addGameHistory(painting(roundIndex + 1));
    scoreRound({ roundIndex, ...outcome });
  });
};

// The fact sheet is a modal dialog: the browser's showModal opens it.
const dialogMembers = {
  showModal() {
    this.open = true;
  },
};

const mountGameEnd = (locale = "fr") => {
  i18n.global.locale.value = locale;
  const router = createRouter({ history: createMemoryHistory(), routes });
  const root = { children: [] };
  const app = createTestApp(GameEnd, dialogMembers).use(router).use(i18n);
  app.mount(root);
  mounted.push(app);
  return { root, router };
};

const textsOf = (root, tags) =>
  findAll(root, tags).map((node) => textOf(node).replace(/\s+/g, " ").trim());

// What a round's line says: its title, its result and time, its points.
const roundLines = (root) =>
  findAll(root, ["li"]).map((li) => textsOf(li, ["strong", "span"]));

test("each round shows its painting, title, result, points and time", () => {
  playGame();
  const { root } = mountGameEnd();

  assert.deepEqual(roundLines(root), [
    ["Tableau 1", "Trouvé · 3 s", "+ 90"],
    ["Tableau 2", "Peintre seul · 6 s", "+ 40"],
    ["Tableau 3", "Passé · 12 s", "+ 0"],
    ["Tableau 4", "Raté · 30 s", "+ 0"],
  ]);
  const images = findAll(root, ["img"]).map((node) => node.props.src);
  assert.deepEqual(images, ["/1.jpg", "/2.jpg", "/3.jpg", "/4.jpg"]);
});

test("the rounds' points add up to the total, shown out of the best possible score", () => {
  playGame();
  const { root } = mountGameEnd();

  const roundPoints = state.gameHistory.reduce((sum, round) => sum + round.points, 0);
  assert.equal(roundPoints, state.playerScore);
  // 10 rounds of 100 points at most, in every difficulty.
  assert.equal(textsOf(root, ["h1"])[0], "Ton score est de 130 points sur 1000 !");
});

test("beating the record shows a message, and the record is still there after a reload", () => {
  playGame();
  const first = mountGameEnd();
  assert.equal(textsOf(first.root, ["p"])[0], "Nouveau record !");
  mounted.splice(0).forEach((app) => app.unmount());

  // A worse game after a reload: same storage, record kept, no message.
  setDifficulty("medium");
  addGameHistory(painting(5));
  scoreRound({ roundIndex: 0, result: "FOUND", points: 50, seconds: 15 });
  const second = mountGameEnd();

  assert.equal(textsOf(second.root, ["p"])[0], "Record (Moyen) : 130 points");
  assert.equal(storage.getItem("facettes.record.medium"), "130");
});

test("a game without points sets no record", () => {
  setDifficulty("hard");
  addGameHistory(painting(1));
  scoreRound({ roundIndex: 0, result: "MISSED", points: 0, seconds: 30 });
  const { root } = mountGameEnd();

  assert.equal(textsOf(root, ["p"])[0], "Record (Difficile) : 0 point");
});

test("Replay starts a game at once, in the same difficulty", async () => {
  playGame();
  const { root, router } = mountGameEnd();
  const replay = findAll(root, ["button"]).find((node) => textOf(node).trim() === "Rejouer");
  const navigated = new Promise((resolve) => router.afterEach(resolve));

  replay.props.onClick();
  await navigated;

  assert.equal(router.currentRoute.value.name, "Game");
  assert.equal(state.difficulty, "medium");
  assert.equal(state.gameHistory.length, 0);
});

test("Home goes back to the home screen", () => {
  playGame();
  const { root } = mountGameEnd();
  const links = findAll(root, ["a"]).map((node) => [textOf(node).trim(), node.props.href]);
  assert.deepEqual(links, [["Accueil", "/"]]);
});

// Clicks the painting of a round: its fact sheet opens.
const openSheet = async (root, roundIndex) => {
  findAll(root, ["li"])[roundIndex].children.find((node) => node.tag === "button").props.onClick();
  await nextTick();
  const [dialog] = findAll(root, ["dialog"]);
  return { open: dialog.open, texts: textsOf(dialog, ["h2", "p"]), links: findAll(dialog, ["a"]).map((a) => a.props) };
};

test("clicking a painting opens its fact sheet, with its Wikipedia page", async () => {
  playGame();
  const { root } = mountGameEnd();

  const sheet = await openSheet(root, 1);

  assert.equal(sheet.open, true);
  assert.deepEqual(sheet.texts, ["Tableau 2", "Johannes Vermeer, 1665", "Musée : Musée Mauritshuis"]);
  assert.deepEqual(
    sheet.links.map(({ href, target }) => ({ href, target })),
    [{ href: "https://fr.wikipedia.org/wiki/Tableau_2", target: "_blank" }]
  );
  assert.equal(findAll(root, ["dialog"]).flatMap((d) => findAll(d, ["img"]))[0].props.src, "/2.jpg");
});

test("the fact sheet's museum and Wikipedia page are in the interface's language", async () => {
  playGame();
  const { root } = mountGameEnd("en");

  const sheet = await openSheet(root, 0);

  assert.equal(sheet.texts[2], "Museum: Mauritshuis Museum");
  assert.equal(sheet.links[0].href, "https://en.wikipedia.org/wiki/Painting_1");
});

test("the fact sheet leaves out what is not known", async () => {
  setDifficulty("easy");
  addGameHistory({ ...painting(1), year: null, museum: null, wikipedia: { fr: null, en: null } });
  scoreRound({ roundIndex: 0, result: "MISSED", points: 0, seconds: 30 });
  const { root } = mountGameEnd();

  const sheet = await openSheet(root, 0);

  assert.deepEqual(sheet.texts, ["Tableau 1", "Johannes Vermeer"]);
  assert.deepEqual(sheet.links, []);
});
