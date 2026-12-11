import { test, afterEach, vi } from "vitest";
import assert from "node:assert/strict";
import { createRouter, createMemoryHistory } from "vue-router";
import { routes } from "../router/index.js";
import { setDifficulty } from "../store/index.js";
import i18n from "../i18n.js";
import Game from "./Game.vue";
import { createTestApp, findAll } from "./testRenderer.js";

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
  addEventListener() {}, // v-model listens to the field
  removeEventListener() {},
};

const mounted = [];
afterEach(() => mounted.splice(0).forEach((app) => app.unmount()));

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

test("Easy proposes catalog titles, official and alternative, as the player types", async () => {
  const root = await startGame("easy");
  const titles = suggestedTitles(root);

  assert.equal(autocomplete(root), "on");

  assert.ok(titles.includes("La Jeune Fille à la perle"));
  assert.ok(titles.includes("Girl with a Pearl Earring"));
  // Out of the Easy pool too: the list does not give the pool away.
  assert.ok(titles.includes("Marie-Antoinette, reine de France"));
});

test("Medium and Hard propose no title", async () => {
  for (const difficulty of ["medium", "hard"]) {
    const root = await startGame(difficulty);
    assert.deepEqual(suggestedTitles(root), []);
    assert.equal(autocomplete(root), "off");
  }
});

test("Easy and Medium show the title hint, Hard shows none", async () => {
  assert.equal(titleHints(await startGame("easy")).length, 1);
  assert.equal(titleHints(await startGame("medium")).length, 1);
  assert.equal(titleHints(await startGame("hard")).length, 0);
});
