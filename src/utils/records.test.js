import { test, beforeEach, vi } from "vitest";
import assert from "node:assert/strict";
import { bestScore, saveRecord } from "./records.js";
import { fakeStorage } from "../views/testRenderer.js";

beforeEach(() => vi.stubGlobal("localStorage", fakeStorage()));

test("no record before a first game", () => {
  assert.equal(bestScore("easy"), 0);
});

test("each difficulty keeps its own record", () => {
  saveRecord("easy", 830);
  saveRecord("hard", 120);

  assert.equal(bestScore("easy"), 830);
  assert.equal(bestScore("hard"), 120);
  assert.equal(bestScore("medium"), 0);
});

test("a stored value that is not a score counts as no record", () => {
  localStorage.setItem("facettes.record.easy", "abc");
  assert.equal(bestScore("easy"), 0);
});

test("without storage (blocked by the browser), there is no record and no error", () => {
  const blocked = () => {
    throw new Error("SecurityError");
  };
  vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });

  saveRecord("easy", 830);
  assert.equal(bestScore("easy"), 0);
});
