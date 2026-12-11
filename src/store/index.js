import { reactive } from "vue";
import catalog from "../data/paintings.json";
import mutations from "./mutations.js";
import { rankByPopularity } from "../utils/paintingPool.js";
import { acceptedTitles } from "../utils/catalog.js";

// A difficulty plays the first `poolSize` paintings of this list.
export const paintingList = rankByPopularity(catalog);

// The one place that sets the difficulties. Home's descriptions read
// `rounds` and `poolSize` from here; their wording names `suggestions` and
// `showTitleHint`: change it with them.
// `suggestions`: the field proposes catalog titles as the player types.
// `showTitleHint`: the title's letters show, more and more, during the round.
const everyDifficulty = { rounds: 10, time: 30 };
export const DIFFICULTIES = {
  easy: { ...everyDifficulty, poolSize: 40, suggestions: true, showTitleHint: true },
  medium: { ...everyDifficulty, poolSize: 80, suggestions: false, showTitleHint: true },
  hard: {
    ...everyDifficulty,
    poolSize: paintingList.length,
    suggestions: false,
    showTitleHint: false,
  },
};

// Every title a player can type, from the whole catalog: the suggestions do
// not give the difficulty pool away.
export const catalogTitles = [...new Set(catalog.flatMap(acceptedTitles))].sort(
  (a, b) => a.localeCompare(b, "fr")
);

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
