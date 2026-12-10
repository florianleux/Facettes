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
  min-height: 100vh;
  background: repeat url("./assets/bg.png");
  color: rgba(0, 0, 0, 0.87);
  font-family: system-ui, sans-serif;
  line-height: 1.5;
}

h1.game-title {
  padding-top: 52px;
  font-family: Made;
  font-size: 55px;
  text-align: center;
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
