<template>
  <div class="game-end">
    <h1>
      {{
        $t("GAME_END.SCORE", {
          score: state.playerScore,
          points: $t("POINTS", state.playerScore),
        })
      }}
    </h1>
    <RouterLink :to="{ name: 'Home' }" class="btn">
      {{ $t("GAME_END.NEW_GAME") }}
    </RouterLink>

    <h2>{{ $t("GAME_END.GALLERY") }}</h2>
    <div class="gallery">
      <figure v-for="painting in state.gameHistory" :key="painting.id">
        <img :src="painting.imageUrl" :alt="painting.title" loading="lazy" />
        <figcaption>{{ painting.title }}</figcaption>
      </figure>
    </div>
  </div>
</template>

<script setup>
import { state } from "../store/index.js";
</script>

<style scoped>
.game-end {
  padding: 28px clamp(12px, 5vw, 56px);
}
h1 {
  margin-bottom: 28px;
  text-align: center;
}
h2 {
  margin: 32px 0 12px;
  font-family: Mermaid;
  font-size: 25px;
  text-align: center;
}
.gallery {
  /* As many 200 px columns as fit, 4 at most: 1 on a phone. */
  columns: 200px 4;
  column-gap: 24px;
}
figure {
  break-inside: avoid;
  padding: 12px 0;
}
img {
  display: block;
  width: 100%;
}
figcaption {
  margin-top: 16px;
  font-family: Made;
  font-size: 18px;
  font-weight: bold;
  text-align: center;
}
</style>
