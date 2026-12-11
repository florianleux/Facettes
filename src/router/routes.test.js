import { test, beforeEach } from "vitest";
import assert from "node:assert/strict";
import { createRouter, createMemoryHistory } from "vue-router";
import { routes } from "./index.js";
import {
  state,
  setDifficulty,
  addGameHistory,
  scoreRound,
  paintingList,
} from "../store/index.js";

const openAt = async (path) => {
  const router = createRouter({ history: createMemoryHistory(), routes });
  await router.push(path);
  return router.currentRoute.value.name;
};

beforeEach(() => {
  state.gameStarted = false;
  state.gameHistory = [];
});

test("opening the game or its end directly (page refresh) goes back home", async () => {
  assert.equal(await openAt("/game"), "Home");
  assert.equal(await openAt("/game-end"), "Home");
});

test("a started game opens", async () => {
  setDifficulty("easy");
  assert.equal(await openAt("/game"), "Game");
});

test("the game end needs at least one round played, and every round ended", async () => {
  setDifficulty("easy");
  assert.equal(await openAt("/game-end"), "Home");

  // Back from a replayed game, its first round still running.
  addGameHistory(paintingList[0]);
  assert.equal(await openAt("/game-end"), "Home");

  scoreRound({ roundIndex: 0, result: "SKIPPED", points: 0, seconds: 4 });
  assert.equal(await openAt("/game-end"), "GameEnd");
});

test("going back to the game after it ended goes home, not into a half-scored game", async () => {
  setDifficulty("easy");
  addGameHistory(paintingList[0]);
  assert.equal(await openAt("/game"), "Home");
});

test("the old difficulty choice address leads home", async () => {
  assert.equal(await openAt("/start"), "Home");
});
