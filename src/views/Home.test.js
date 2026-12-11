import { test, afterEach } from "vitest";
import assert from "node:assert/strict";
import { createRouter, createMemoryHistory } from "vue-router";
import { routes } from "../router/index.js";
import { state } from "../store/index.js";
import i18n from "../i18n.js";
import Home from "./Home.vue";
import { createTestApp, textOf, findAll } from "./testRenderer.js";

const mounted = [];
const mountHome = (locale) => {
  i18n.global.locale.value = locale;
  const router = createRouter({ history: createMemoryHistory(), routes });
  const root = { children: [] };
  const app = createTestApp(Home).use(router).use(i18n);
  app.mount(root);
  mounted.push(app);
  return { root, router };
};

afterEach(() => mounted.splice(0).forEach((app) => app.unmount()));

// The text of each rule, button and description.
const blocks = (root) => findAll(root, ["li", "button", "p"]).map((node) => textOf(node).trim());

test("Home explains the game in 3 lines, then offers the 3 difficulties in French", () => {
  assert.deepEqual(blocks(mountHome("fr").root), [
    "Un tableau apparaît pixelisé, puis se précise.",
    "Tape son titre.",
    "Plus tu réponds vite, plus tu marques.",
    "Facile",
    "10 tableaux au hasard parmi les 40 plus populaires de la galerie, avec des titres proposés pendant que tu tapes : idéal pour se mettre en jambes !",
    "Moyen",
    "10 tableaux au hasard parmi les 80 plus populaires de la galerie, sans titres proposés. Le peintre seul rapporte la moitié des points : on ne rigole plus !",
    "Difficile",
    "10 tableaux au hasard parmi toute la galerie, sans indice de titre : le défi ultime !",
  ]);
});

test("Home explains the game in 3 lines, then offers the 3 difficulties in English", () => {
  assert.deepEqual(blocks(mountHome("en").root), [
    "A painting appears pixelated, then sharpens.",
    "Type its title.",
    "The faster you answer, the more you score.",
    "Easy",
    "10 random paintings from the 40 most popular in the gallery, with titles suggested as you type: perfect for warming up!",
    "Medium",
    "10 random paintings from the 80 most popular in the gallery, no titles suggested. The painter alone earns half the points: now we're getting serious!",
    "Hard",
    "10 random paintings from the entire gallery, with no title hint: the ultimate challenge!",
  ]);
});

test.each([
  ["Moyen", "medium"],
  ["Difficile", "hard"],
  ["Facile", "easy"],
])("one click on %s starts a game in that difficulty", async (label, difficulty) => {
  const { root, router } = mountHome("fr");
  const button = findAll(root, ["button"]).find((node) => textOf(node).trim() === label);
  const navigated = new Promise((resolve) => router.afterEach(resolve));

  button.props.onClick();
  await navigated;

  assert.equal(state.difficulty, difficulty);
  assert.equal(router.currentRoute.value.name, "Game");
});
