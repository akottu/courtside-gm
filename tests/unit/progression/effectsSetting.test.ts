// The effects setting (src/domain/progression/effects, kept by src/data/effectsSetting): Full, Moments only or Off,
// Moments only until someone picks, and the inline script that puts it on <html data-fx> before the page paints.
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { runInNewContext } from "node:vm";
import { DEFAULT_EFFECTS, EFFECTS_BOOT, EFFECTS_KEY, parseEffects } from "@/domain/progression/effects";
import { loadEffects, saveEffects } from "@/data/effectsSetting";

/** A browser's storage for one test: a Map, or one that refuses (a private window). */
function storage(blocked = false) {
  const m = new Map<string, string>();
  const no = () => {
    throw new Error("SecurityError");
  };
  return {
    getItem: (k: string) => (blocked ? no() : (m.get(k) ?? null)),
    setItem: (k: string, v: string) => (blocked ? no() : void m.set(k, v)),
    map: m,
  };
}
const g = globalThis as unknown as { localStorage?: unknown };
afterEach(() => delete g.localStorage);

/** What the boot script sets on <html> with this stored value (or storage that throws). */
function boot(stored: string | null, blocked = false): string | undefined {
  const attrs: Record<string, string> = {};
  const s = storage(blocked);
  if (stored !== null) s.map.set(EFFECTS_KEY, stored);
  runInNewContext(EFFECTS_BOOT, {
    localStorage: s,
    document: { documentElement: { setAttribute: (k: string, v: string) => (attrs[k] = v) } },
  });
  return attrs["data-fx"];
}

// ── Happy ───────────────────────────────────────────────────────────

test("a saved level is loaded back, and the boot script puts it on <html>", () => {
  const s = storage();
  g.localStorage = s;
  assert.equal(saveEffects("full"), true);
  assert.equal(s.map.get(EFFECTS_KEY), "full");
  assert.equal(loadEffects(), "full");
  assert.equal(boot("full"), "full");
  assert.equal(boot("off"), "off");
});

// ── Sad ─────────────────────────────────────────────────────────────

test("with nothing saved it's Moments only: still, on the page and from the boot script", () => {
  g.localStorage = storage();
  assert.equal(DEFAULT_EFFECTS, "moments");
  assert.equal(loadEffects(), "moments");
  assert.equal(boot(null), "moments");
});

test("storage that refuses: the default, nothing thrown, and saving says it wasn't kept", () => {
  g.localStorage = storage(true);
  assert.equal(loadEffects(), "moments");
  assert.equal(saveEffects("off"), false);
  assert.equal(boot(null, true), undefined, "the boot script leaves <html> alone: the stylesheet treats that as still");
});

// ── Invalid ─────────────────────────────────────────────────────────

test("a stored value that isn't a level (old, edited, wrong case) is the default", () => {
  for (const v of ["", "FULL", "on", "moments ", "undefined"]) {
    assert.equal(parseEffects(v), "moments", JSON.stringify(v));
    assert.equal(boot(v), "moments", JSON.stringify(v));
  }
  assert.equal(parseEffects(null), "moments");
  assert.equal(parseEffects(undefined), "moments");
});
