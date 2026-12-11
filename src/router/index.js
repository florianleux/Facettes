import { state } from "../store/index.js";

const home = { name: "Home" };

export const routes = [
  {
    path: "/",
    name: "Home",
    component: () => import("../views/Home.vue"),
  },
  // The former difficulty choice screen: Home offers the difficulties now.
  { path: "/start", redirect: home },
  {
    path: "/game",
    name: "Game",
    component: () => import("../views/Game.vue"),
    // Only a game just chosen: none runs after a page refresh, and going
    // back to an ended game would restart it on the old score.
    beforeEnter: () =>
      (state.gameStarted && state.gameHistory.length === 0) || home,
  },
  {
    path: "/game-end",
    name: "GameEnd",
    component: () => import("../views/GameEnd.vue"),
    beforeEnter: () =>
      (state.gameStarted && state.gameHistory.length > 0) || home,
  },
];
