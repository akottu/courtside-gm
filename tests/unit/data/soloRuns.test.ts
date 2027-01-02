// A solo run kept in this browser (src/data/soloRuns.ts runStore): the run in play, resumed only when it reads as
// one, and the best run, kept only when beaten; storage that refuses keeps nothing and breaks nothing.
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { runStore } from "@/data/soloRuns";

/** A browser's storage for one test: a Map, or one that refuses everything (a private window). */
function useStorage(blocked = false) {
  const m = new Map<string, string>();
  const no = () => {
    throw new Error("SecurityError");
  };
  (globalThis as unknown as { localStorage: unknown }).localStorage = {
    getItem: (k: string) => (blocked ? no() : (m.get(k) ?? null)),
    setItem: (k: string, v: string) => (blocked ? no() : void m.set(k, v)),
    removeItem: (k: string) => (blocked ? no() : void m.delete(k)),
  };
  return m;
}
afterEach(() => delete (globalThis as unknown as { localStorage?: unknown }).localStorage);

interface Run {
  round: number;
}
const store = () => runStore<Run>("run-key", "best-key", (d) => d.round > 1);

// ── Happy ───────────────────────────────────────────────────────────

test("a run saved is the run loaded, until it's cleared", () => {
  const m = useStorage();
  const s = store();
  s.save({ round: 3 });
  assert.deepEqual(s.load(), { round: 3 });
  assert.equal(m.get("run-key"), JSON.stringify({ round: 3 }));
  s.clear();
  assert.equal(s.load(), null);
});

test("the best run is kept only when it's beaten", () => {
  useStorage();
  const s = store();
  assert.equal(s.best(), 0);
  s.saveBest(5);
  s.saveBest(3);
  assert.equal(s.best(), 5);
  s.saveBest(8);
  assert.equal(s.best(), 8);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a kept run that no longer reads as one (round 1) isn't resumed", () => {
  useStorage();
  const s = store();
  s.save({ round: 1 });
  assert.equal(s.load(), null);
});

test("storage that refuses keeps nothing and throws nothing", () => {
  useStorage(true);
  const s = store();
  s.save({ round: 4 });
  s.saveBest(9);
  s.clear();
  assert.equal(s.load(), null);
  assert.equal(s.best(), 0);
});

// ── Invalid ─────────────────────────────────────────────────────────

test("a kept run that isn't JSON, or isn't an object, reads as none", () => {
  const m = useStorage();
  const s = store();
  m.set("run-key", "{not json");
  assert.equal(s.load(), null);
  m.set("run-key", "null");
  assert.equal(s.load(), null);
  m.set("best-key", "lots");
  assert.equal(s.best(), 0);
});
