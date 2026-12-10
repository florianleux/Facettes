<template>
  <div class="home">
    <RouterLink :to="{ name: 'GameChoice' }" class="btn">
      {{ $t("HOME.NEW_GAME") }}
    </RouterLink>
  </div>
</template>

<style scoped>
.home {
  padding-top: 76px;
}
</style>
