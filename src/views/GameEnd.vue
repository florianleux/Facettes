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
        <!-- The painting and its title open its fact sheet. -->
        <button type="button" class="open-sheet" @click="openSheet(round)">
          <!-- No alt: the title right after names the button. -->
          <img :src="round.imageUrl" alt="" loading="lazy" />
          <strong class="title">{{ round.title }}</strong>
          <span class="detail">
            {{ $t(`GAME_END.RESULT.${round.result}`) }} ·
            {{ $t("GAME_END.SECONDS", { seconds: round.seconds }) }}
          </span>
        </button>
        <strong class="points main-font">+ {{ round.points }}</strong>
      </li>
    </ol>

    <!-- Esc, the button, or a click outside (where supported) closes it. -->
    <dialog ref="sheet" class="sheet" closedby="any" @close="opened = null">
      <template v-if="opened">
        <img :src="opened.imageUrl" :alt="opened.title" />
        <h2 class="title">{{ opened.title }}</h2>
        <p>{{ painterAndYear(opened) }}</p>
        <p v-if="museum">{{ $t("GAME_END.SHEET.MUSEUM", { museum }) }}</p>
        <a v-if="wikipedia" :href="wikipedia" target="_blank" rel="noopener">
          {{ $t("GAME_END.SHEET.WIKIPEDIA") }}
        </a>
        <form method="dialog">
          <button class="btn">{{ $t("GAME_END.SHEET.CLOSE") }}</button>
        </form>
      </template>
    </dialog>
  </div>
</template>

<script setup>
import { ref, computed } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { state, DIFFICULTIES, setDifficulty } from "../store/index.js";
import { maxScore } from "../utils/rules.js";
import { bestScore, saveRecord } from "../utils/records.js";
import { painterAndYear } from "../utils/catalog.js";

const router = useRouter();
const { locale } = useI18n();
const max = maxScore(DIFFICULTIES[state.difficulty]);

// Read once, as the screen opens: the game's score is saved if it beats it.
const record = bestScore(state.difficulty);
const newRecord = state.playerScore > record;
if (newRecord) saveRecord(state.difficulty, state.playerScore);

// The round whose fact sheet is open; its museum and Wikipedia page in the
// interface's language, null when not known.
const sheet = ref(null);
const opened = ref(null);
const museum = computed(() => opened.value?.museum?.[locale.value]);
const wikipedia = computed(() => opened.value?.wikipedia?.[locale.value]);

function openSheet(round) {
  opened.value = round;
  sheet.value.showModal();
}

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
  grid-template-columns: 1fr auto;
  gap: 12px;
  align-items: center;
  padding: 8px 0 8px 8px;
  border-left: 4px solid transparent;
}
.open-sheet {
  display: grid;
  grid-template-columns: 72px 1fr;
  column-gap: 12px;
  align-items: center;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.open-sheet img {
  grid-row: span 2;
}
.open-sheet .title {
  align-self: end;
}
.open-sheet .detail {
  align-self: start;
}
li + li {
  border-top: 1px solid rgba(0, 0, 0, 0.12);
}
li img {
  display: block;
  width: 72px;
  height: 72px;
  object-fit: cover;
  border-radius: 4px;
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

/* The fact sheet: the painting, then what is known of it. */
.sheet {
  width: min(480px, calc(100% - 24px));
  max-height: calc(100dvh - 24px);
  margin: auto;
  padding: 20px;
  border: 0;
  border-radius: 8px;
  box-shadow: 0 7px 30px 0 #000000cf;
  text-align: center;
}
.sheet::backdrop {
  background: rgba(0, 0, 0, 0.6);
}
.sheet img {
  display: block;
  max-width: 100%;
  max-height: 50dvh;
  margin: 0 auto 12px;
  border-radius: 4px;
}
.sheet .title {
  font-size: 22px;
}
.sheet p {
  font-family: Mermaid;
  font-size: 17px;
}
.sheet a {
  display: inline-block;
  margin-top: 8px;
  color: #1565c0;
  font-family: Made;
}
.sheet .btn {
  margin-top: 16px;
}
</style>
