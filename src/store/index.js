import Vue from "vue";
import Vuex from "vuex";
import paintingList from "@/data/paintings.json";
import mutations from "./mutations";

Vue.use(Vuex);

export default new Vuex.Store({
  state: {
    paintingList,
    gameHistory: [],
    playerScore: 0,
    difficulty: "easy",
    gameStarted: false, // Flag to track if game was properly started
    settings: {
      easy: {
        rounds: 10,
        maxIndex: 40,
        time: 30,
      },
      medium: {
        rounds: 15,
        maxIndex: 80,
        time: 30,
      },
      hard: {
        rounds: 20,
        maxIndex: paintingList.length,
        time: 30,
      },
      custom: {
        rounds: null,
        maxIndex: null,
        time: null,
      },
    },
  },
  mutations,
  actions: {
    setDifficulty({ commit }, value) {
      commit("SET_DIFFICULTY", value);
    },
    scoreRound({ commit }, payload) {
      commit("SCORE_ROUND", payload);
    },
    addGameHistory({ commit }, painting) {
      commit("ADD_GAME_HISTORY", painting);
    },
  },
  modules: {},
});
