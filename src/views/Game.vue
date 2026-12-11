<template>
  <div class="game">
    <!-- Round, clock and score in one compact bar, above the painting. -->
    <div class="top-bar main-font">
      <div class="rounds">
        <div>{{ $t("GAME.ROUND") }}</div>
        <div class="value">{{ currentRound }}/{{ settings.rounds }}</div>
      </div>
      <div
        class="timer"
        :class="{ urgent: !roundOver && isTimerUrgent(timer) }"
      >
        <template v-if="!roundOver">{{ timer }}</template>
      </div>
      <div class="score">
        <div v-if="points > 0" class="points">+ {{ points }}</div>
        <div class="value">{{ state.playerScore }}</div>
        <div>{{ $t("POINTS", state.playerScore) }}</div>
      </div>
    </div>

    <!-- Takes the height left: the painting is fitted into it. -->
    <div ref="board" class="board">
      <canvas ref="canvas"></canvas>
    </div>

    <div class="panel">
      <div v-if="loading" />
      <div v-else-if="roundOver">
        <div v-if="timer === 0" class="time-up">
          <svg class="frown" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="10" />
            <circle cx="8.5" cy="9.5" r="1.5" class="filled" />
            <circle cx="15.5" cy="9.5" r="1.5" class="filled" />
            <path d="M8 17a5 5 0 0 1 8 0" />
          </svg>
          <div class="main-font">{{ $t("GAME.TIME_UP") }}</div>
        </div>
        <h1>{{ pickedPainting.title }}</h1>
        <h3>{{ painterAndYear(pickedPainting) }}</h3>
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
      <form v-else @submit.prevent="submit">
        <h1 v-if="settings.showTitleHint" class="title-hint" :aria-label="titleTip">
          <span v-for="(word, i) in hintWords" :key="i" class="hint-word">
            <span
              v-for="(char, j) in word"
              :key="j"
              :class="{ 'hint-letter': char === HIDDEN_LETTER || isLetter(char) }"
              >{{ char === HIDDEN_LETTER ? "\u00a0" : char }}</span
            >
          </span>
        </h1>
        <!-- Right above the field, so it shows wherever the field shows. -->
        <div role="status" class="validation">
          <div
            v-if="validation.show"
            :key="validation.count"
            class="snackbar"
            :class="validation.color"
          >
            {{ validation.text }}
          </div>
        </div>
        <!-- One row: the field and the button stay above the keyboard.
             The title list joins the field after two letters: before, the
             browser would show all of it (arrow, double click). -->
        <div class="guess-row">
          <input
            ref="guessInput"
            v-model="titleGuess"
            class="guess-input"
            enterkeyhint="send"
            :autocomplete="settings.suggestions ? 'on' : 'off'"
            :list="titleGuess.trim().length >= 2 ? 'catalog-titles' : undefined"
            :aria-label="$t('GAME.GUESS')"
          />
          <button type="button" class="btn" @click="showAnswer">
            {{ $t("GAME.SKIP") }}
          </button>
        </div>
      </form>
    </div>

    <!-- Built once per game, out of the round's form, which comes and goes. -->
    <datalist v-if="settings.suggestions" id="catalog-titles" v-once>
      <option v-for="title in catalogTitles" :key="title" :value="title" />
    </datalist>
  </div>
</template>

<script setup>
import {
  ref,
  reactive,
  computed,
  nextTick,
  onMounted,
  onBeforeUnmount,
} from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import {
  state,
  paintingList,
  catalogTitles,
  DIFFICULTIES,
  scoreRound,
  addGameHistory,
} from "../store/index.js";
import {
  HIDDEN_LETTER,
  isLetter,
  letterRevealOrder,
  titleHint,
} from "../utils/stringHelpers.js";
import {
  judgeGuess,
  guessAfter,
  isTimerUrgent,
  roundOutcome,
  pixelSize,
  PIXELATION_STEPS,
  revealedRatio,
} from "../utils/rules.js";
import { createPool, loadNextPainting } from "../utils/paintingPool.js";
import { painterAndYear } from "../utils/catalog.js";
import { fitSize } from "../utils/layout.js";

const VALIDATION_COLORS = {
  SUCCESS: "success",
  PAINTER: "info",
  CLOSE: "warning",
  WRONG: "error",
};

const router = useRouter();
const { t } = useI18n();

const settings = DIFFICULTIES[state.difficulty];
const pool = createPool(paintingList.length, settings.poolSize);

const board = ref(null);
const canvas = ref(null);
const loading = ref(true);
// Won, skipped or time up: the solution shows.
const roundOver = ref(false);
const guessInput = ref(null);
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
// `count` redraws the message at each guess, so the same verdict twice
// still shows and is read out again.
const validation = reactive({ text: "", color: "", show: false, count: 0 });

let image = null;
// Display size of the painting.
let width = 0;
let height = 0;
// Letters of the hint are revealed at each pixelation step.
let revealOrder = [];
let step = 0;
// Set on the first valid answer, before the 700 ms reveal ends the round.
let roundWon = false;
// Seconds left when the painter was first given, null until then.
let painterSecondsLeft = null;
let stepTimer = null;
let countdownTimer = null;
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
  clearTimeout(stepTimer);
  clearTimeout(countdownTimer);
}

// One small drawing per step; CSS stretches it to the display size, pixelated.
// `size` is the size of a "pixel" in display pixels: 1 draws the painting sharp.
function render(size) {
  const element = canvas.value;
  if (!element) return;
  element.width = Math.max(1, Math.round(width / size));
  element.height = Math.max(1, Math.round(height / size));
  element.getContext("2d").drawImage(image, 0, 0, element.width, element.height);
}

// The painting fits the board, in width and in height, in proportion.
// Returns false when its size is unchanged.
function fitCanvas() {
  const fitted = fitSize(
    image.naturalWidth,
    image.naturalHeight,
    board.value.clientWidth,
    board.value.clientHeight
  );
  if (fitted.width === width && fitted.height === height) return false;
  ({ width, height } = fitted);
  canvas.value.style.width = `${width}px`;
  canvas.value.style.height = `${height}px`;
  return true;
}

// The board changes size with the window, the keyboard and the panel below:
// the painting is fitted again, at the same step.
const boardObserver = new ResizeObserver(() => {
  if (!image || loading.value || !fitCanvas()) return;
  render(roundOver.value ? 1 : pixelSize(step, height));
});

// The visual viewport shrinks when the virtual keyboard opens, the layout
// viewport does not (iOS): the game screen takes the visible height only.
// Times the zoom, so a pinch zoom does not shrink it. Back to the top, as
// Safari may have scrolled down to show the field above the keyboard.
function updateViewportHeight() {
  const { height: visibleHeight, scale } = window.visualViewport;
  document.documentElement.style.setProperty(
    "--viewport-height",
    `${visibleHeight * scale}px`
  );
  window.scrollTo(0, 0);
}

// The painting and the hint change together, at each pixelation step.
// The last step, before time is up, shows the end setting of the hint.
function showStep(next) {
  step = next;
  render(pixelSize(step, height));
  titleTip.value = titleHint(
    pickedPainting.value.title,
    revealOrder,
    revealedRatio(step / (PIXELATION_STEPS - 1))
  );
}

// Pixelation steps are evenly spread over the round: the last one is sharp.
function startPixelation() {
  stepTimer = setTimeout(() => {
    showStep(step + 1);
    if (step < PIXELATION_STEPS - 1) startPixelation();
  }, (settings.time * 1000) / PIXELATION_STEPS);
}

// When time is up, the solution shows at once.
function startTimer() {
  clearTimeout(countdownTimer);
  countdownTimer = setTimeout(() => {
    timer.value--;
    if (timer.value > 0) startTimer();
    else showAnswer();
  }, 1000);
}

// How the current round ended, at this second.
const roundEnd = (titleFound) => ({
  roundIndex: currentRound.value - 1,
  ...roundOutcome(settings.time, timer.value, titleFound, painterSecondsLeft),
});

// The message stays until the next guess, so the player can read it.
function showValidation(verdict) {
  validation.text = t(`VALIDATION.${verdict}`, {
    painter: pickedPainting.value.author,
  });
  validation.color = VALIDATION_COLORS[verdict];
  validation.show = true;
  validation.count++;
}

function submit() {
  if (roundWon) return;

  const verdict = judgeGuess(titleGuess.value, pickedPainting.value);
  if (verdict === "SKIP") {
    showAnswer();
    return;
  }
  // The round goes on: the painter's points count only if the title is not found.
  if (verdict === "PAINTER") painterSecondsLeft ??= timer.value;
  showValidation(verdict);
  titleGuess.value = guessAfter(verdict, titleGuess.value);

  if (verdict === "SUCCESS") {
    roundWon = true;
    cleanupTimers(); // the clock stops on a valid answer
    const round = roundEnd(true);
    points.value = round.points;

    setTimeout(() => scoreRound(round), 600);
    setTimeout(() => {
      points.value = 0;
      render(1);
      roundOver.value = true;
    }, 700);
  }
}

// Skip, or time up: the painting shows sharp. The round scores only the
// painter's share, if the painter was given.
function showAnswer() {
  if (roundWon) return;
  cleanupTimers();
  roundOver.value = true;
  render(1);

  const round = roundEnd(false);
  scoreRound(round);
  if (round.points > 0) {
    points.value = round.points;
    setTimeout(() => (points.value = 0), 700);
  }
}

function loadNextRound() {
  // The round (timer and pixelation) starts only once the image is shown.
  cleanupTimers();
  loading.value = true;
  roundWon = false;
  painterSecondsLeft = null;
  roundOver.value = false;
  titleGuess.value = "";
  validation.show = false;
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
  addGameHistory(painting);

  image = loadedImage;
  fitCanvas();

  showStep(0);
  loading.value = false;
  startTimer();
  startPixelation();
  // The player can type at once, without clicking the field.
  nextTick(() => guessInput.value?.focus());
}

onMounted(() => {
  updateViewportHeight();
  window.visualViewport.addEventListener("resize", updateViewportHeight);
  boardObserver.observe(board.value);
  loadNextRound();
});

onBeforeUnmount(() => {
  unmounted = true;
  cleanupTimers();
  boardObserver.disconnect();
  window.visualViewport.removeEventListener("resize", updateViewportHeight);
  document.documentElement.style.removeProperty("--viewport-height");
});
</script>

<style scoped>
/* A column as high as main: the board takes what the bar and panel leave. */
.game {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  min-height: 0;
  padding: 8px 12px 0;
}

.top-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
  max-width: 800px;
  margin: 0 auto;
  text-align: center;
  line-height: 1;
}

.rounds,
.score {
  position: relative;
  min-width: 70px;
}

.top-bar .value {
  font-size: 25px;
  font-weight: bold;
}

/* Its margins, not padding, so its client size is the room for the painting. */
.board {
  display: flex;
  flex: 1 1 0;
  justify-content: center;
  align-items: center;
  min-height: 0;
  margin: 8px 8px 16px;
}

canvas {
  display: block;
  border-radius: 5px;
  box-shadow: 0 7px 30px 0 #000000cf;
  background: black;
  image-rendering: pixelated;
}

.timer {
  min-height: 40px;
  font-size: 40px;
}

.urgent {
  color: var(--error);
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
  padding: 0 0 16px;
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

.panel > div > .btn {
  margin-top: 16px;
}

.time-up {
  margin-bottom: 16px;
}

.title-hint {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 12px 0.8em;
  margin-bottom: 8px;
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

.guess-row {
  display: flex;
  gap: 8px;
  align-items: center;
  max-width: 600px;
  margin: 0 auto;
}

.guess-input {
  flex: 1;
  min-width: 0;
  height: 48px;
  padding: 0 12px;
  border: 0;
  border-radius: 4px;
  background: white;
  box-shadow: var(--shadow-raised);
  font-size: 16px;
  text-align: center;
}

/* Room kept for the message, so the field does not move when it shows. */
.validation {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 48px;
  margin-bottom: 8px;
}

.snackbar {
  min-width: min(344px, 100%);
  padding: 8px 16px;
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
.info {
  background: #2196f3;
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

/* The points won fly in under the score, clear of the timer. */
.score .points {
  position: absolute;
  top: 100%;
  right: 0;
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

/* Low screens (a phone, keyboard open, or turned): smaller texts. */
@media (max-height: 600px) {
  h1 {
    font-size: 22px;
  }
  .timer {
    min-height: 30px;
    font-size: 30px;
  }
  .validation {
    min-height: 36px;
    margin-bottom: 4px;
  }
  .panel > div > .btn,
  .time-up {
    margin-top: 8px;
    margin-bottom: 8px;
  }
}
</style>
