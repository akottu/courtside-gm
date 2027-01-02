// Light and dark (src/domain/site/theme, kept by src/data/themeSetting): System until someone picks, Light or Dark
// when pinned, dark everywhere light isn't allowed yet (the preview), and the inline script that puts it on
// <html data-theme> before the page paints.
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { runInNewContext } from "node:vm";
import {
  DEFAULT_THEME_CHOICE,
  LIGHT_FOR_EVERYONE,
  PREFERS_LIGHT,
  THEME_BOOT,
  THEME_KEY,
  THEME_PREVIEW_KEY,
  lightAllowed,
  parseThemeChoice,
  resolveTheme,
  type ThemeChoice,
} from "@/domain/site/theme";
import { loadThemeChoice, loadThemePreview, saveThemeChoice, saveThemePreview } from "@/data/themeSetting";

/** A browser's storage for one test: a Map, or one that refuses (a private window). */
function storage(blocked = false) {
  const m = new Map<string, string>();
  const no = () => {
    throw new Error("SecurityError");
  };
  return {
    getItem: (k: string) => (blocked ? no() : (m.get(k) ?? null)),
    setItem: (k: string, v: string) => (blocked ? no() : void m.set(k, v)),
    removeItem: (k: string) => (blocked ? no() : void m.delete(k)),
    map: m,
  };
}
const g = globalThis as unknown as { localStorage?: unknown };
afterEach(() => delete g.localStorage);

/** What the boot script puts on <html> for this browser: its saved choice, the preview, and the device's setting. */
function boot({
  choice = null,
  preview = false,
  deviceLight = false,
  blocked = false,
}: {
  choice?: string | null;
  preview?: boolean;
  deviceLight?: boolean;
  blocked?: boolean;
}): string | undefined {
  const attrs: Record<string, string> = {};
  const s = storage(blocked);
  if (choice !== null) s.map.set(THEME_KEY, choice);
  if (preview) s.map.set(THEME_PREVIEW_KEY, "1");
  runInNewContext(THEME_BOOT, {
    localStorage: s,
    matchMedia: (q: string) => ({ matches: q === PREFERS_LIGHT && deviceLight }),
    document: { documentElement: { setAttribute: (k: string, v: string) => (attrs[k] = v) } },
  });
  return attrs["data-theme"];
}

// ── Happy ───────────────────────────────────────────────────────────

test("with the preview on, a pinned choice wins and System follows the device, on the page and from the boot script", () => {
  const cases: [ThemeChoice, boolean, "light" | "dark"][] = [
    ["light", false, "light"],
    ["dark", true, "dark"],
    ["system", true, "light"],
    ["system", false, "dark"],
  ];
  for (const [choice, deviceLight, want] of cases) {
    assert.equal(resolveTheme(choice, deviceLight, true), want, `${choice}, device light ${deviceLight}`);
    assert.equal(boot({ choice, preview: true, deviceLight }), want, `boot: ${choice}, device light ${deviceLight}`);
  }
});

test("a saved choice and the preview are loaded back, and turning the preview off removes it", () => {
  const s = storage();
  g.localStorage = s;
  assert.equal(saveThemeChoice("light"), true);
  assert.equal(s.map.get(THEME_KEY), "light");
  assert.equal(loadThemeChoice(), "light");
  assert.equal(saveThemePreview(true), true);
  assert.equal(loadThemePreview(), true);
  assert.equal(saveThemePreview(false), true);
  assert.equal(s.map.has(THEME_PREVIEW_KEY), false);
  assert.equal(loadThemePreview(), false);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("until the owner opens light, a player without the preview sees dark whatever they picked or their device says", () => {
  assert.equal(LIGHT_FOR_EVERYONE, false);
  assert.equal(lightAllowed(false), false, "no preview: light isn't allowed");
  assert.equal(lightAllowed(true), true, "the preview allows it");
  for (const choice of ["light", "system", "dark"] as const) {
    assert.equal(resolveTheme(choice, true, false), "dark", choice);
    assert.equal(boot({ choice, deviceLight: true }), "dark", `boot: ${choice}`);
  }
});

test("with nothing saved it's System, which is dark on a dark device", () => {
  g.localStorage = storage();
  assert.equal(DEFAULT_THEME_CHOICE, "system");
  assert.equal(loadThemeChoice(), "system");
  assert.equal(loadThemePreview(), false);
  assert.equal(boot({ preview: true }), "dark");
});

test("storage that refuses: System and no preview, nothing thrown, saving says it wasn't kept, <html> left dark", () => {
  g.localStorage = storage(true);
  assert.equal(loadThemeChoice(), "system");
  assert.equal(loadThemePreview(), false);
  assert.equal(saveThemeChoice("light"), false);
  assert.equal(saveThemePreview(true), false);
  assert.equal(boot({ blocked: true }), undefined, "the boot script leaves <html> alone: the stylesheet shows dark");
});

// ── Invalid ─────────────────────────────────────────────────────────

test("a stored value that isn't a choice (old, edited, wrong case) is System", () => {
  for (const v of ["", "LIGHT", "auto", "light ", "undefined"]) {
    assert.equal(parseThemeChoice(v), "system", JSON.stringify(v));
    assert.equal(boot({ choice: v, preview: true, deviceLight: false }), "dark", JSON.stringify(v));
    assert.equal(boot({ choice: v, preview: true, deviceLight: true }), "light", JSON.stringify(v));
  }
});

test('a preview value other than "1" is no preview', () => {
  const s = storage();
  s.map.set(THEME_PREVIEW_KEY, "true");
  g.localStorage = s;
  assert.equal(loadThemePreview(), false);
});
