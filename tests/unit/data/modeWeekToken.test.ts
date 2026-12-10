/**
 * Action: the Mode of the Week page keeps today's ranked try for the browser
 * tab (keepModeWeekToken, keptModeWeekToken in src/data/modeWeekStart.ts), so
 * a reload mid-draft carries on with the try instead of being told it's
 * taken and saving the game as practice.
 *
 * The tab's storage is a stand-in Map (node has no sessionStorage).
 */
import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { keepModeWeekToken, keptModeWeekToken } from "@/data/modeWeekStart";

const g = globalThis as { sessionStorage?: unknown };
let store: Map<string, string>;

beforeEach(() => {
  store = new Map();
  g.sessionStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  };
});
afterEach(() => {
  delete g.sessionStorage;
});

// ── Happy path ────────────────────────────────────────────────────────────────

test("a token kept for a player's week and day comes back for that week and day", () => {
  keepModeWeekToken("u1", "2026-12-10", "2026-12-10", "tok-1");
  assert.equal(keptModeWeekToken("u1", "2026-12-10", "2026-12-10"), "tok-1");
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("another player, another day or another week gets nothing back", () => {
  keepModeWeekToken("u1", "2026-12-10", "2026-12-10", "tok-1");
  assert.equal(keptModeWeekToken("u2", "2026-12-10", "2026-12-10"), null);
  assert.equal(keptModeWeekToken("u1", "2026-12-10", "2026-12-11"), null);
  assert.equal(keptModeWeekToken("u1", "2026-12-17", "2026-12-10"), null);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("storage that throws (blocked, private mode) keeps nothing and reads nothing, without throwing", () => {
  g.sessionStorage = {
    getItem: () => {
      throw new Error("blocked");
    },
    setItem: () => {
      throw new Error("blocked");
    },
  };
  assert.doesNotThrow(() => keepModeWeekToken("u1", "2026-12-10", "2026-12-10", "tok-1"));
  assert.equal(keptModeWeekToken("u1", "2026-12-10", "2026-12-10"), null);
});
