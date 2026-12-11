<template>
  <div class="game-end">
    <h1>
      {{
        $t("GAME_END.SCORE", {
          score: state.playerScore,
          max,
          points: $t("POINTS", state.playerScore),
        })
      }}
    </h1>
    <p class="record main-font" :class="{ beaten: newRecord }">
      {{
        newRecord
          ? $t("GAME_END.NEW_RECORD")
          : $t("GAME_END.RECORD", {
              difficulty: $t(`DIFFICULTY.${state.difficulty.toUpperCase()}`),
              score: record,
              points: $t("POINTS", record),
            })
      }}
    </p>
    <div class="actions">
      <button class="btn" @click="replay">{{ $t("GAME_END.REPLAY") }}</button>
      <RouterLink :to="{ name: 'Home' }" class="btn">
        {{ $t("GAME_END.HOME") }}
      </RouterLink>
    </div>

    <ol class="rounds">
      <li
        v-for="round in state.gameHistory"
        :key="round.id"
        :class="round.result.toLowerCase()"
      >
        <img :src="round.imageUrl" :alt="round.title" loading="lazy" />
        <div>
          <strong class="title">{{ round.title }}</strong>
          <span class="detail">
            {{ $t(`GAME_END.RESULT.${round.result}`) }} ·
            {{ $t("GAME_END.SECONDS", { seconds: round.seconds }) }}
          </span>
        </div>
        <strong class="points main-font">+ {{ round.points }}</strong>
      </li>
    </ol>
  </div>
</template>

<script setup>
import { useRouter } from "vue-router";
import { state, DIFFICULTIES, setDifficulty } from "../store/index.js";
import { maxScore } from "../utils/rules.js";
import { bestScore, saveRecord } from "../utils/records.js";

const router = useRouter();
const max = maxScore(DIFFICULTIES[state.difficulty]);

// Read once, as the screen opens: the game's score is saved if it beats it.
const record = bestScore(state.difficulty);
const newRecord = state.playerScore > record;
if (newRecord) saveRecord(state.difficulty, state.playerScore);

function replay() {
  setDifficulty(state.difficulty);
  router.push({ name: "Game" });
}
</script>

<style scoped>
.game-end {
  padding: 28px clamp(12px, 5vw, 56px);
}
h1 {
  text-align: center;
}
.record {
  margin: 8px 0 20px;
  font-size: 20px;
  text-align: center;
}
.record.beaten {
  color: #4caf50;
  font-size: 26px;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 16px;
}
.actions .btn {
  margin: 0;
}
.rounds {
  max-width: 640px;
  margin: 28px auto 0;
  list-style: none;
}
/* One line per round: the painting, its title and result, its points. */
li {
  display: grid;
  grid-template-columns: 72px 1fr auto;
  gap: 12px;
  align-items: center;
  padding: 8px 0 8px 8px;
  border-left: 4px solid transparent;
}
li + li {
  border-top: 1px solid rgba(0, 0, 0, 0.12);
}
img {
  display: block;
  width: 72px;
  height: 72px;
  object-fit: cover;
  border-radius: 4px;
}
.title,
.detail {
  display: block;
}
.title {
  font-family: Made;
  font-size: 18px;
  font-weight: bold;
  line-height: 1.2;
}
.detail {
  font-family: Mermaid;
  font-size: 15px;
}
.points {
  font-size: 20px;
  font-weight: normal;
  white-space: nowrap;
}
.found {
  border-left-color: #4caf50;
}
.painter {
  border-left-color: #2196f3;
}
.skipped {
  border-left-color: #9e9e9e;
}
.missed {
  border-left-color: var(--error);
}
</style>
