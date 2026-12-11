// Tests run in Node, but .vue files are compiled for the browser, as in the
// app: a component test can then mount a screen and click its buttons.
export default {
  name: "node-client",
  viteEnvironment: "client",
  setup: () => ({ teardown() {} }),
};
