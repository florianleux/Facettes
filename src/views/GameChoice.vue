<template>
  <div class="game-choice">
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
.game-choice {
  padding: 48px 12px 0;
}
.btn {
  margin-top: 16px;
}
.game-mode {
  margin: 8px 0 32px;
  font-family: Mermaid;
  font-size: 15px;
  font-style: italic;
  text-align: center;
}
</style>
