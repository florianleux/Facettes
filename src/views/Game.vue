<template>
  <div class="game">
    <div class="board">
      <canvas ref="canvas"></canvas>
      <div class="timer" :class="{ beating: timer > 0 }">
        <template v-if="!success && timer > 0">{{ timer }}</template>
      </div>
    </div>

    <div class="panel">
      <div v-if="loading" />
      <div v-else-if="success || answerShown">
        <h1>{{ pickedPainting.title }}</h1>
        <h3>{{ pickedPainting.author }}</h3>
        <button
          v-if="currentRound < settings.rounds && pool.length > 0"
          class="btn"
          @click="loadNextRound"
        >
          {{ $t("GAME.NEXT") }}
        </button>
        <RouterLink v-else :to="{ name: 'GameEnd' }" class="btn">
          {{ $t("GAME.SUMMARY") }}
        </RouterLink>
      </div>
      <form
        v-else-if="timer > 0"
        autocomplete="off"
        class="game-form"
        @submit.prevent="submit"
      >
        <h1 class="title-hint" :aria-label="titleTip">
          <span v-for="(word, i) in hintWords" :key="i" class="hint-word">
            <span
              v-for="(char, j) in word"
              :key="j"
              :class="{ 'hint-letter': char === HIDDEN_LETTER || isLetter(char) }"
              >{{ char === HIDDEN_LETTER ? "\u00a0" : char }}</span
            >
          </span>
        </h1>
        <input
          v-model="titleGuess"
          class="guess-input"
          :aria-label="$t('GAME.GUESS')"
        />
        <div role="status">
          <div
            v-if="validation.show"
            class="snackbar"
            :class="validation.color"
          >
            {{ validation.text }}
          </div>
        </div>
      </form>
      <div v-else class="time-up">
        <svg class="frown" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <circle cx="8.5" cy="9.5" r="1.5" class="filled" />
          <circle cx="15.5" cy="9.5" r="1.5" class="filled" />
          <path d="M8 17a5 5 0 0 1 8 0" />
        </svg>
        <div class="main-font">{{ $t("GAME.TIME_UP") }}</div>
        <button class="btn" @click="showAnswer">
          {{ $t("GAME.SOLUTION") }}
        </button>
      </div>
    </div>

    <div class="rounds">
      <div>Round</div>
      <div class="value">{{ currentRound }}/{{ settings.rounds }}</div>
    </div>
    <div class="score">
      <div v-if="points > 0" class="points">+ {{ points }}</div>
      <div class="value">{{ state.playerScore }}</div>
      <div class="text">{{ $t("POINTS", state.playerScore) }}</div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onBeforeUnmount } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import {
  state,
  paintingList,
  DIFFICULTIES,
  scoreRound,
  addGameHistory,
} from "../store/index.js";
import { IMAGE_RENDERING } from "../utils/constants.js";
import {
  HIDDEN_LETTER,
  isLetter,
  letterRevealOrder,
  titleHint,
} from "../utils/stringHelpers.js";
import {
  checkAnswer,
  roundPoints,
  nextPercent,
  revealedRatio,
} from "../utils/rules.js";
import { createPool, loadNextPainting } from "../utils/paintingPool.js";

const VALIDATION_COLORS = { SUCCESS: "success", CLOSE: "warning", WRONG: "error" };

const router = useRouter();
const { t } = useI18n();

const settings = DIFFICULTIES[state.difficulty];
const stepDelay =
  Math.floor(settings.time / IMAGE_RENDERING.TIMER_DIVISIONS) * 1000;
const pool = createPool(paintingList.length, settings.poolSize);
// Pixelation steps that fire before time is up: the last one shows the end hint.
const hintSteps = Math.ceil((settings.time * 1000) / stepDelay) - 1;

const canvas = ref(null);
const loading = ref(true);
const success = ref(false);
const answerShown = ref(false);
// Each round adds its painting to the history as it starts.
const currentRound = computed(() => state.gameHistory.length);
const pickedPainting = ref(null);
const titleTip = ref("");
// One array of characters per word, so each letter gets its own slot.
const hintWords = computed(() =>
  titleTip.value.split(" ").map((word) => Array.from(word))
);
const titleGuess = ref("");
const timer = ref(0);
const points = ref(0);
const validation = reactive({ text: "", color: "", show: false });

let image = null;
let width = 0;
let height = 0;
let percent = 0;
// Letters of the hint are revealed at each pixelation step.
let revealOrder = [];
let renderStep = 0;
// Set on the first valid answer, before the 700 ms reveal sets success.
let roundWon = false;
let renderTimer = null;
let countdownTimer = null;
let validationTimer = null;
let unmounted = false;

function loadImageElement(url) {
  return new Promise((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => {
      console.error("Failed to load image:", url);
      reject();
    };
    element.src = url;
  });
}

function cleanupTimers() {
  clearTimeout(renderTimer);
  clearTimeout(countdownTimer);
}

// One small drawing per step; CSS stretches it to the display size, pixelated.
function render(sharpness) {
  const element = canvas.value;
  if (!element) return;
  element.width = Math.max(1, Math.round(width * sharpness));
  element.height = Math.max(1, Math.round(height * sharpness));
  element.getContext("2d").drawImage(image, 0, 0, element.width, element.height);
}

function showHint() {
  const elapsed = renderStep / hintSteps;
  titleTip.value = titleHint(
    pickedPainting.value.title,
    revealOrder,
    revealedRatio(elapsed)
  );
}

function startRender() {
  clearTimeout(renderTimer);
  if (percent < 1 && timer.value > 0) {
    renderTimer = setTimeout(() => {
      percent = nextPercent(percent);
      render(percent);
      renderStep++;
      showHint();
      if (percent < 0.99 && timer.value > 0) startRender();
    }, stepDelay);
  }
}

function startTimer() {
  clearTimeout(countdownTimer);
  if (timer.value > 0 && !success.value) {
    countdownTimer = setTimeout(() => {
      timer.value--;
      startTimer();
    }, 1000);
  }
}

function showValidation(verdict) {
  validation.text = t(`VALIDATION.${verdict}`);
  validation.color = VALIDATION_COLORS[verdict];
  validation.show = true;
  clearTimeout(validationTimer);
  validationTimer = setTimeout(() => (validation.show = false), 1300);
}

function submit() {
  if (roundWon) return;

  const verdict = checkAnswer(titleGuess.value, pickedPainting.value.title);
  showValidation(verdict);

  if (verdict === "SUCCESS") {
    roundWon = true;
    cleanupTimers(); // the clock stops on a valid answer
    points.value = roundPoints(percent);
    const round = { roundIndex: currentRound.value - 1, points: points.value };

    setTimeout(() => scoreRound(round), 600);
    setTimeout(() => {
      points.value = 0;
      percent = 1;
      render(1);
      success.value = true;
    }, 700);
  }

  setTimeout(() => {
    titleGuess.value = "";
  }, 1000);
}

function showAnswer() {
  answerShown.value = true;
  render(1);
}

function loadNextRound() {
  // The round (timer and pixelation) starts only once the image is shown.
  cleanupTimers();
  loading.value = true;
  success.value = false;
  roundWon = false;
  answerShown.value = false;
  timer.value = settings.time;

  const element = canvas.value;
  element.getContext("2d").clearRect(0, 0, element.width, element.height);

  // Once the player has left the game, stop loading images.
  loadNextPainting(pool, (index) =>
    unmounted
      ? Promise.reject()
      : loadImageElement(paintingList[index].imageUrl)
  ).then((next) => {
    if (unmounted) return;
    if (!next) {
      router.push({ name: "GameEnd" });
      return;
    }
    startRound(paintingList[next.index], next.image);
  });
}

function startRound(painting, loadedImage) {
  pickedPainting.value = painting;
  revealOrder = letterRevealOrder(painting.title);
  renderStep = 0;
  showHint();
  percent = IMAGE_RENDERING.INITIAL_PERCENT;
  addGameHistory(painting);

  image = loadedImage;
  width = image.naturalWidth;
  height = image.naturalHeight;
  const maxHeight = window.innerHeight * 0.5;
  if (height > maxHeight) {
    width *= maxHeight / height;
    height = maxHeight;
  }
  width = Math.floor(width);
  height = Math.floor(height);
  canvas.value.style.width = `${width}px`;
  canvas.value.style.height = `${height}px`;

  render(percent);
  loading.value = false;
  startTimer();
  startRender();
}

onMounted(loadNextRound);

onBeforeUnmount(() => {
  unmounted = true;
  cleanupTimers();
  clearTimeout(validationTimer);
});
</script>

<style scoped>
.game {
  padding: 12px;
}

.board {
  position: relative;
  width: fit-content;
  margin: 64px auto 16px;
}

canvas {
  display: block;
  border-radius: 5px;
  box-shadow: 0 7px 30px 0 #000000cf;
  background: black;
  image-rendering: pixelated;
}

.timer {
  position: absolute;
  top: -10px;
  right: -70px;
  width: 50px;
  font-family: Made;
  font-size: 40px;
  text-align: center;
}

.beating {
  animation: heart-beat 1.3s ease-in-out infinite;
}

@keyframes heart-beat {
  0%,
  28%,
  70% {
    transform: scale(1);
  }
  14%,
  42% {
    transform: scale(1.3);
  }
}

.panel {
  padding: 44px 12px;
  text-align: center;
}

h1 {
  font-family: Made;
  font-size: 30px;
}

h3 {
  font-family: Mermaid;
  font-size: 20px;
}

.panel .btn {
  margin-top: 16px;
}

.time-up .btn {
  margin-top: 24px;
}

.game-form {
  position: relative;
}

.title-hint {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 12px 0.8em;
  margin-bottom: 24px;
}

.hint-word {
  display: inline-flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px 0.2em;
}

.hint-letter {
  min-width: 0.8em;
  border-bottom: 3px solid currentColor;
  text-align: center;
}

.guess-input {
  display: block;
  width: 100%;
  max-width: 500px;
  height: 48px;
  margin: 0 auto;
  padding: 0 12px;
  border: 0;
  border-radius: 4px;
  background: white;
  box-shadow: var(--shadow-raised);
  font-size: 16px;
  text-align: center;
}

.snackbar {
  position: absolute;
  right: 0;
  bottom: -70px;
  left: 0;
  width: fit-content;
  min-width: min(344px, 100%);
  margin: 0 auto;
  padding: 14px 16px;
  border-radius: 4px;
  box-shadow: 0 3px 5px -1px rgba(0, 0, 0, 0.2),
    0 6px 10px 0 rgba(0, 0, 0, 0.14), 0 1px 18px 0 rgba(0, 0, 0, 0.12);
  color: white;
  font-family: Made;
  font-size: 0.875rem;
}

.success {
  background: #4caf50;
}
.warning {
  background: #fb8c00;
}
.error {
  background: var(--error);
}

.frown {
  display: block;
  width: 36px;
  height: 36px;
  margin: 0 auto;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
}
.frown .filled {
  fill: currentColor;
  stroke: none;
}

.frown,
.time-up .main-font {
  color: var(--error);
}

.rounds {
  position: fixed;
  right: 15px;
  bottom: 110px;
  margin-right: 10px;
  transform: rotate(8deg);
  font-family: Made;
  text-align: center;
}

.rounds .value {
  font-size: 25px;
  line-height: 1;
}

.score {
  position: fixed;
  right: 20px;
  bottom: 20px;
  margin-top: 15px;
  transform: rotate(8deg);
  font-family: Made;
  text-align: center;
}

.score .points {
  position: absolute;
  bottom: 50px;
  left: -60px;
  font-size: 30px;
  white-space: nowrap;
  animation: fade-in-up 1s;
}

@keyframes fade-in-up {
  from {
    opacity: 0;
    transform: translate3d(0, 100%, 0);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.score .value {
  font-size: 75px;
  font-weight: bold;
  line-height: 0.8;
}

.score .text {
  line-height: 1;
}
</style>
