// Starting a game from the New game screen (cpuStartHref, friendModeChoice,
// startCopy, and newGameHref for the New game button after a game; src/domain/modes/catalog.ts): where Play goes vs the CPU, the
// Custom game id for a friend, and what the button says for each opponent.
import assert from "node:assert/strict";
import { test } from "node:test";
import { MODE_CATALOG, cpuStartHref, friendModeChoice, newGameHref, startCopy } from "@/domain/modes/catalog";

const mode = (id: string) => {
  const m = MODE_CATALOG.find((x) => x.id === id);
  assert.ok(m, id);
  return m;
};

// ── Happy ────────────────────────────────────────────────────────────

test("a 1v1 mode vs the CPU goes to its page with the pool and the level", () => {
  assert.equal(cpuStartHref(mode("blacktop"), "lakers-legends", "pro"), "/blacktop?category=lakers-legends&diff=pro");
});

test("Standard drops its own random pool for the one picked", () => {
  assert.equal(cpuStartHref(mode("standard"), "mvps", "starter"), "/draft?category=mvps&diff=starter");
});

test("solo runs and group fields go to their own page, which picks its pools and CPUs", () => {
  assert.equal(cpuStartHref(mode("gauntlet"), "mvps", "pro"), "/gauntlet");
  assert.equal(cpuStartHref(mode("group-gauntlet"), "mvps", "pro"), mode("group-gauntlet").href);
});

test("The Cut is set up as Custom game's gauntlet; other modes keep their id", () => {
  assert.equal(friendModeChoice("group-gauntlet"), "gauntlet");
  assert.equal(friendModeChoice("mystery"), "mystery");
});

test("New game after a game opens on the same opponent with the mode picked", () => {
  assert.equal(newGameHref("cpu", "deficit"), "/play/new?vs=cpu&mode=deficit");
  assert.equal(newGameHref("online", "group-gauntlet"), "/play/new?vs=online&mode=group-gauntlet");
});

test("the button says what happens for each opponent", () => {
  assert.equal(startCopy("cpu", mode("standard")).cta, "Play");
  assert.equal(startCopy("friend", mode("standard")).cta, "Set up the game");
  assert.equal(startCopy("online", mode("standard")).cta, "Find a game");
  assert.equal(startCopy("online", mode("group-gauntlet")).cta, "Join the lobby");
  assert.match(startCopy("cpu", mode("mystery")).note, /Mystery rating/);
  assert.equal(startCopy("solo", mode("gauntlet")).cta, "Play");
  assert.equal(startCopy("solo", mode("higher-lower")).cta, "Play today's puzzle");
});

// ── Invalid ──────────────────────────────────────────────────────────

test("a pool id with odd characters is escaped in the link", () => {
  assert.equal(cpuStartHref(mode("mystery"), "a&b c", "pro"), "/mystery?category=a%26b%20c&diff=pro");
});

test("New game without a mode leaves the mode to New game, and an odd mode id is escaped", () => {
  assert.equal(newGameHref("solo"), "/play/new?vs=solo");
  assert.equal(newGameHref("cpu", "a&b"), "/play/new?vs=cpu&mode=a%26b");
});
