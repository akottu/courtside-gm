/** seedBrowserGame: seeds the page's one game in the browser; does nothing on the server. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { currentSeed, random, seedBrowserGame, withSeed } from "@/domain/rng";

/** Runs `fn` as if in a browser (a global `window`), then removes it and clears any page seed. */
function inBrowser(fn: () => void) {
  const g = globalThis as { window?: unknown };
  g.window = {};
  try {
    fn();
  } finally {
    seedBrowserGame(null);
    delete g.window;
  }
}

test("in the browser, the page's draws come from the seed and match the same seed on the server", () => {
  const server = withSeed("page-seed", () => random("x"));
  inBrowser(() => {
    seedBrowserGame("page-seed");
    assert.equal(currentSeed(), "page-seed");
    assert.equal(random("x"), server);
  });
  assert.equal(currentSeed(), null);
});

test("in the browser, a null seed goes back to unseeded draws", () => {
  inBrowser(() => {
    seedBrowserGame("page-seed");
    seedBrowserGame(null);
    assert.equal(currentSeed(), null);
  });
});

test("on the server it does nothing", () => {
  assert.equal(typeof window, "undefined");
  seedBrowserGame("page-seed");
  assert.equal(currentSeed(), null);
});
