import js from "@eslint/js";
import pluginVue from "eslint-plugin-vue";
import globals from "globals";

export default [
  { ignores: ["dist/", ".worktrees/"] },
  js.configs.recommended,
  ...pluginVue.configs["flat/essential"],
  {
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
    },
  },
  {
    // Route views are named after their route (Home, Game).
    files: ["src/views/*.vue"],
    rules: { "vue/multi-word-component-names": "off" },
  },
];
