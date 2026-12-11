import { test } from "vitest";
import assert from "node:assert/strict";
import { fitSize } from "./layout.js";

test("a portrait painting fills the height of a wide space, in proportion", () => {
  assert.deepEqual(fitSize(960, 1200, 1000, 400), { width: 320, height: 400 });
});

test("a landscape painting fills the width of a narrow space, in proportion", () => {
  // 375 px wide phone: the painting no longer overflows the screen.
  assert.deepEqual(fitSize(960, 640, 351, 600), { width: 351, height: 234 });
});

test("a painting is never shown larger than its own size", () => {
  assert.deepEqual(fitSize(960, 758, 2000, 1500), { width: 960, height: 758 });
});

test("sizes are whole pixels, inside the space", () => {
  const { width, height } = fitSize(960, 809, 333, 333);
  assert.ok(Number.isInteger(width) && Number.isInteger(height));
  assert.ok(width <= 333 && height <= 333);
});

test("an empty space gives a 1 px painting, never 0", () => {
  assert.deepEqual(fitSize(960, 758, 0, 0), { width: 1, height: 1 });
});
