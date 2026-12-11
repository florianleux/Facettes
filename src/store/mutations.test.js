import { test } from "vitest";
import assert from "node:assert/strict";
import mutations from "./mutations.js";

const catalog = () => [
  { id: 1, title: "La Jeune Fille à la perle" },
  { id: 2, title: "La Naissance de Vénus" },
];

const newGame = () => ({ playerScore: 0, gameHistory: [] });

test("a round is scored only once, whatever the number of valid answers", () => {
  const state = newGame();
  mutations.ADD_GAME_HISTORY(state, catalog()[0]);

  mutations.SCORE_ROUND(state, { roundIndex: 0, points: 4 });
  mutations.SCORE_ROUND(state, { roundIndex: 0, points: 4 });
  mutations.SCORE_ROUND(state, { roundIndex: 0, points: 4 });

  assert.equal(state.playerScore, 4);
  assert.equal(state.gameHistory[0].points, 4);
});

test("each round of a game is scored on its own", () => {
  const state = newGame();
  const paintings = catalog();
  mutations.ADD_GAME_HISTORY(state, paintings[0]);
  mutations.ADD_GAME_HISTORY(state, paintings[1]);

  mutations.SCORE_ROUND(state, { roundIndex: 0, points: 4 });
  mutations.SCORE_ROUND(state, { roundIndex: 1, points: 2 });

  assert.equal(state.playerScore, 6);
  assert.deepEqual(
    state.gameHistory.map((round) => round.points),
    [4, 2]
  );
});

test("scoring a round that was not played changes nothing", () => {
  const state = newGame();

  mutations.SCORE_ROUND(state, { roundIndex: 0, points: 4 });

  assert.equal(state.playerScore, 0);
});

test("the game history keeps copies, so the catalog never carries points", () => {
  const paintings = catalog();
  const firstGame = newGame();
  mutations.ADD_GAME_HISTORY(firstGame, paintings[0]);
  mutations.SCORE_ROUND(firstGame, { roundIndex: 0, points: 4 });

  assert.ok(paintings.every((painting) => !("points" in painting)));
  assert.equal(firstGame.gameHistory[0].title, paintings[0].title);

  const secondGame = newGame();
  mutations.ADD_GAME_HISTORY(secondGame, paintings[0]);

  assert.equal(secondGame.playerScore, 0);
  assert.equal(secondGame.gameHistory[0].points, null);
});

test("a round keeps how it ended: result, points and seconds", () => {
  const state = newGame();
  mutations.ADD_GAME_HISTORY(state, catalog()[0]);
  assert.equal(state.gameHistory[0].result, null);

  mutations.SCORE_ROUND(state, { roundIndex: 0, result: "SKIPPED", points: 0, seconds: 12 });
  mutations.SCORE_ROUND(state, { roundIndex: 0, result: "FOUND", points: 50, seconds: 15 });

  assert.equal(state.playerScore, 0);
  assert.deepEqual(
    { ...state.gameHistory[0] },
    { ...catalog()[0], result: "SKIPPED", points: 0, seconds: 12 }
  );
});
