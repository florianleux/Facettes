<template>
  <main>
    <h1 class="game-title">Facettes</h1>
    <RouterView />
  </main>
</template>

<style>
@font-face {
  font-family: "Made";
  src: url("./assets/fonts/made.otf") format("opentype");
}
@font-face {
  font-family: "Mermaid";
  src: url("./assets/fonts/mermaid.ttf") format("truetype");
}

:root {
  --error: #ff5252;
  --shadow-raised: 0 3px 1px -2px rgba(0, 0, 0, 0.2),
    0 2px 2px 0 rgba(0, 0, 0, 0.14), 0 1px 5px 0 rgba(0, 0, 0, 0.12);
}

*,
::before,
::after {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

*:not(input) {
  user-select: none;
}

body {
  background: repeat url("./assets/bg.png");
  color: rgba(0, 0, 0, 0.87);
  font-family: system-ui, sans-serif;
  line-height: 1.5;
}

main {
  display: flex;
  flex-direction: column;
  min-height: 100dvh;
}

/* The game screen fits the visible height, virtual keyboard open or not:
   Game.vue sets --viewport-height to the height left above the keyboard. */
main:has(> .game) {
  height: var(--viewport-height, 100dvh);
  min-height: 0;
}

h1.game-title {
  padding-top: 52px;
  font-family: Made;
  font-size: 55px;
  text-align: center;
}

/* On a low computer screen, a smaller title leaves the painting more room. */
@media (max-height: 700px) {
  main:has(> .game) .game-title {
    padding-top: 12px;
    font-size: 36px;
  }
}

/* On a phone, the painting needs the room more than the title does. */
@media (max-width: 600px), (max-height: 500px) {
  main:has(> .game) .game-title {
    display: none;
  }
}

.main-font {
  font-family: Made;
}

.btn {
  display: block;
  margin: 0 auto;
  height: 36px;
  padding: 0 16px;
  border: 0;
  border-radius: 4px;
  background: #f5f5f5;
  box-shadow: var(--shadow-raised);
  color: inherit;
  font-family: Made;
  font-size: 0.875rem;
  letter-spacing: 0.09em;
  line-height: 36px;
  text-align: center;
  text-decoration: none;
  text-transform: uppercase;
  cursor: pointer;
  width: fit-content;
}
.btn:hover {
  background: #e8e8e8;
}
</style>
