import { createApp } from "vue";
import { createRouter, createWebHistory } from "vue-router";
import App from "./App.vue";
import { routes } from "./router/index.js";
import i18n from "./i18n.js";

const router = createRouter({ history: createWebHistory(), routes });
createApp(App).use(router).use(i18n).mount("#app");
