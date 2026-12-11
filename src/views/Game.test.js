import { test, afterEach, vi } from "vitest";
import { nextTick } from "vue";
import assert from "node:assert/strict";
import { createRouter, createMemoryHistory } from "vue-router";
import { routes } from "../router/index.js";
import { state, setDifficulty, paintingList } from "../store/index.js";
import i18n from "../i18n.js";
import Game from "./Game.vue";
import { createTestApp, findAll, textOf } from "./testRenderer.js";

// What Game asks of the browser, reduced to what a round needs to start.
vi.stubGlobal("window", {
  visualViewport: { height: 800, scale: 1, addEventListener() {}, removeEventListener() {} },
  scrollTo() {},
});
vi.stubGlobal("document", {
  documentElement: { style: { setProperty() {}, removeProperty() {} } },
});
vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
vi.stubGlobal(
  "Image",
  class {
    naturalWidth = 400;
    naturalHeight = 300;
    set src(url) {
      queueMicrotask(() => this.onload());
    }
  }
);
const elementMembers = {
  style: {},
  clientWidth: 400,
  clientHeight: 300,
  getContext: () => ({ drawImage() {}, clearRect() {} }),
  focus() {},
  // v-model listens to the field: kept, so a test can type in it.
  addEventListener(type, listener) {
    this.listeners = { ...this.listeners, [type]: listener };
  },
  removeEventListener() {},
};

const mounted = [];
afterEach(() => {
  mounted.splice(0).forEach((app) => app.unmount());
  vi.useRealTimers();
});

// A game of this difficulty, once its first painting shows.
const startGame = async (difficulty) => {
  setDifficulty(difficulty);
  const router = createRouter({ history: createMemoryHistory(), routes });
  const root = { children: [] };
  const app = createTestApp(Game, elementMembers).use(router).use(i18n);
  app.mount(root);
  mounted.push(app);
  await new Promise((resolve) => setTimeout(resolve));
  return root;
};

// The titles the field proposes as the player types: none without a list.
const suggestedTitles = (root) => {
  const [field] = findAll(root, ["input"]);
  const list = findAll(root, ["datalist"]).find(
    (node) => node.props.id === field.props.list
  );
  return list ? findAll(list, ["option"]).map((node) => node.props.value) : [];
};

// The round has started: its field shows, with or without a hint above it.
const titleHints = (root) => {
  assert.equal(findAll(root, ["input"]).length, 1);
  return findAll(root, ["h1"]);
};

// "off" would let a browser hide the list.
const autocomplete = (root) => findAll(root, ["input"])[0].props.autocomplete;

// What the player types in the field, without sending it.
const type = async (root, text) => {
  const [field] = findAll(root, ["input"]);
  field.value = text;
  field.listeners.input({ target: field });
  await nextTick();
};

test("Easy proposes catalog titles, official and alternative, as the player types", async () => {
  const root = await startGame("easy");
  await type(root, "la");
  const titles = suggestedTitles(root);

  assert.equal(autocomplete(root), "on");

  assert.ok(titles.includes("La Jeune Fille à la perle"));
  assert.ok(titles.includes("Girl with a Pearl Earring"));
  // Out of the Easy pool too: the list does not give the pool away.
  assert.ok(titles.includes("Marie-Antoinette, reine de France"));
});

test("Easy proposes nothing before two letters: the whole list would give titles away", async () => {
  const root = await startGame("easy");
  assert.deepEqual(suggestedTitles(root), []);
  await type(root, "l");
  assert.deepEqual(suggestedTitles(root), []);
});

test("Medium and Hard propose no title", async () => {
  for (const difficulty of ["medium", "hard"]) {
    const root = await startGame(difficulty);
    await type(root, "la");
    assert.deepEqual(suggestedTitles(root), []);
    assert.equal(autocomplete(root), "off");
  }
});

test("Easy and Medium show the title hint, Hard shows none", async () => {
  assert.equal(titleHints(await startGame("easy")).length, 1);
  assert.equal(titleHints(await startGame("medium")).length, 1);
  assert.equal(titleHints(await startGame("hard")).length, 0);
});

// What the player does in the field: types, then presses Enter.
const answer = (root, guess) => {
  const [field] = findAll(root, ["input"]);
  field.value = guess;
  field.listeners.input({ target: field });
  findAll(root, ["form"])[0].props.onSubmit({ preventDefault() {} });
};

test("a skipped round is kept as skipped, with no points", async () => {
  const root = await startGame("easy");

  answer(root, "");

  assert.deepEqual(
    { result: state.gameHistory[0].result, points: state.gameHistory[0].points },
    { result: "SKIPPED", points: 0 }
  );
  assert.equal(state.gameHistory[0].seconds, 0);
});

test("a round found is kept as found, with its points", async () => {
  const root = await startGame("easy");
  vi.useFakeTimers();

  answer(root, state.gameHistory[0].title);
  vi.advanceTimersByTime(700); // points count during the reveal

  const [round] = state.gameHistory;
  assert.deepEqual(
    { result: round.result, points: round.points, seconds: round.seconds },
    { result: "FOUND", points: 100, seconds: 0 }
  );
  assert.equal(state.playerScore, 100);
});

test("the solution names the painter and the year", async () => {
  const root = await startGame("easy");
  const painting = paintingList.find(({ id }) => id === state.gameHistory[0].id);
  const { author, year } = painting;
  try {
    painting.author = "Johannes Vermeer";
    painting.year = 1665;
    answer(root, ""); // skip: the solution shows
    await nextTick();

    assert.equal(textOf(findAll(root, ["h3"])[0]), "Johannes Vermeer, 1665");
  } finally {
    Object.assign(painting, { author, year });
  }
});
