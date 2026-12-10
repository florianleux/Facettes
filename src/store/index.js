import { reactive } from "vue";
import paintingList from "../data/paintings.json";
import mutations from "./mutations.js";

export { paintingList };

export const DIFFICULTIES = {
  easy: { rounds: 10, maxIndex: 40, time: 30 },
  medium: { rounds: 15, maxIndex: 80, time: 30 },
  hard: { rounds: 20, maxIndex: paintingList.length, time: 30 },
};

export const state = reactive({
  gameHistory: [],
  playerScore: 0,
  difficulty: "easy",
  gameStarted: false, // false after a page refresh: game routes send back home
});

export const setDifficulty = (value) => mutations.SET_DIFFICULTY(state, value);
export const scoreRound = (round) => mutations.SCORE_ROUND(state, round);
export const addGameHistory = (painting) =>
  mutations.ADD_GAME_HISTORY(state, painting);
