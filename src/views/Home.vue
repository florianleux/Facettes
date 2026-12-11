<template>
  <div class="home">
    <ol class="rules">
      <li v-for="(rule, index) in $tm('HOME.RULES')" :key="index">{{ $rt(rule) }}</li>
    </ol>
    <template v-for="level in levels" :key="level">
      <button class="btn" @click="startGame(level)">
        {{ $t(`DIFFICULTY.${level.toUpperCase()}`) }}
      </button>
      <p class="game-mode">
        {{ $t(`DIFFICULTY.${level.toUpperCase()}_DESC`) }}
      </p>
    </template>
  </div>
</template>

<script setup>
import { useRouter } from "vue-router";
import { DIFFICULTIES, setDifficulty } from "../store/index.js";

const levels = Object.keys(DIFFICULTIES);
const router = useRouter();

function startGame(difficulty) {
  setDifficulty(difficulty);
  router.push({ name: "Game" });
}
</script>

<style scoped>
.home {
  padding: 16px 12px 0;
  font-family: Mermaid;
}
/* Right under the title: the rules stay visible without scrolling, even on a phone. */
.rules {
  max-width: 420px;
  margin: 0 auto 8px;
  padding-left: 1.5em;
  font-size: 18px;
}
.btn {
  margin-top: 16px;
}
.game-mode {
  margin: 8px 0 16px;
  font-size: 15px;
  font-style: italic;
  text-align: center;
}
</style>
