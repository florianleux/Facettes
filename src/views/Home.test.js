import { test, afterEach } from "vitest";
import assert from "node:assert/strict";
import { createRenderer } from "vue";
import { createRouter, createMemoryHistory } from "vue-router";
import { routes } from "../router/index.js";
import { state } from "../store/index.js";
import i18n from "../i18n.js";
import Home from "./Home.vue";

const remove = (child) => {
  const siblings = child.parent?.children ?? [];
  const at = siblings.indexOf(child);
  if (at >= 0) siblings.splice(at, 1);
};

// A DOM-less renderer: Home's elements become plain objects whose props
// hold the real event handlers, so a test can click a button.
const { createApp } = createRenderer({
  createElement: (tag) => ({ tag, props: {}, children: [] }),
  createText: (text) => ({ text }),
  createComment: () => ({ text: "" }),
  setText: (node, text) => (node.text = text),
  setElementText: (node, text) => (node.children = [{ text }]),
  insert: (child, parent, anchor) => {
    remove(child); // a move, as in the DOM
    const at = parent.children.indexOf(anchor);
    parent.children.splice(at < 0 ? parent.children.length : at, 0, child);
    child.parent = parent;
  },
  remove,
  patchProp: (node, key, previous, next) => (node.props[key] = next),
  parentNode: (node) => node.parent ?? null,
  nextSibling: (node) => node.parent?.children[node.parent.children.indexOf(node) + 1] ?? null,
});

const mounted = [];
const mountHome = (locale) => {
  i18n.global.locale.value = locale;
  const router = createRouter({ history: createMemoryHistory(), routes });
  const root = { children: [] };
  const app = createApp(Home).use(router).use(i18n);
  app.mount(root);
  mounted.push(app);
  return { root, router };
};

afterEach(() => mounted.splice(0).forEach((app) => app.unmount()));

const textOf = (node) => node.text ?? node.children.map(textOf).join("");

// The elements with one of these tags, in reading order.
const findAll = (node, tags) =>
  tags.includes(node.tag) ? [node] : (node.children ?? []).flatMap((child) => findAll(child, tags));

// The text of each rule, button and description.
const blocks = (root) => findAll(root, ["li", "button", "p"]).map((node) => textOf(node).trim());

test("Home explains the game in 3 lines, then offers the 3 difficulties in French", () => {
  assert.deepEqual(blocks(mountHome("fr").root), [
    "Un tableau apparaît pixelisé, puis se précise.",
    "Tape son titre.",
    "Plus tu réponds vite, plus tu marques.",
    "Facile",
    "10 oeuvres au hasard parmi les 40 tableaux plus populaires de la galerie : idéal pour se mettre en jambes !",
    "Moyen",
    "15 oeuvres au hasard parmi les 80 tableaux plus populaires de la galerie : on ne rigole plus !",
    "Difficile",
    "20 oeuvres au hasard parmi toute la galerie : le défi ultime !",
  ]);
});

test("Home explains the game in 3 lines, then offers the 3 difficulties in English", () => {
  assert.deepEqual(blocks(mountHome("en").root), [
    "A painting appears pixelated, then sharpens.",
    "Type its title.",
    "The faster you answer, the more you score.",
    "Easy",
    "10 random artworks from the 40 most popular paintings in the gallery: perfect for warming up!",
    "Medium",
    "15 random artworks from the 80 most popular paintings in the gallery: now we're getting serious!",
    "Hard",
    "20 random artworks from the entire gallery: the ultimate challenge!",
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
