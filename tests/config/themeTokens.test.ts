// The kit's colour tokens (src/components/kit/theme.css): dark keeps the colours the site has always had, so dark
// screens don't change as tokens come in; every token has a light value; every token class Tailwind offers points at
// a token the stylesheet defines; the mode kinds' dark values are KIND_COLORS.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { KIND_COLORS } from "@/domain/modes/modes";

const ROOT = join(__dirname, "../..");
const css = readFileSync(join(ROOT, "src/components/kit/theme.css"), "utf8");
const config = readFileSync(join(ROOT, "tailwind.config.ts"), "utf8");

/** The `--color-*` values in one block of theme.css, as hex. */
function tokensIn(selector: string): Map<string, string> {
  const start = css.indexOf(`${selector} {`);
  assert.ok(start >= 0, `theme.css has a ${selector} block`);
  const block = css.slice(start, css.indexOf("}", start));
  const hex = (n: string) => Number(n).toString(16).padStart(2, "0");
  return new Map(
    Array.from(block.matchAll(/--color-([\w-]+):\s*(\d+) (\d+) (\d+);/g)).map((m) => [
      m[1],
      `#${hex(m[2])}${hex(m[3])}${hex(m[4])}`,
    ]),
  );
}
const dark = tokensIn(":root");
const light = tokensIn(':root[data-theme="light"]');

test("dark is the colours the site had before tokens: the page, text, cards, wells and warm panels", () => {
  const before: Record<string, string> = {
    background: "#0a0a0a",
    foreground: "#f5f5f5",
    surface: "#121212",
    "surface-sunken": "#0d0d0d",
    "brand-tint": "#1a1305",
    "brand-selected": "#1f1708",
  };
  for (const [name, hex] of Object.entries(before)) assert.equal(dark.get(name), hex, name);
});

test("the neutral tokens' dark values are the neutral steps (and white) the classes they replaced used", () => {
  const steps: Record<string, string> = {
    ink: "#ffffff",
    "ink-bright": "#f5f5f5",
    "ink-soft": "#e5e5e5",
    "ink-body": "#d4d4d4",
    "ink-muted": "#a3a3a3",
    "ink-faint": "#737373",
    "ink-dim": "#525252",
    "ink-off": "#404040",
    "line-loud": "#737373",
    "line-bold": "#525252",
    "line-strong": "#404040",
    line: "#262626",
    "line-faint": "#171717",
    "panel-strong": "#404040",
    "panel-raised": "#262626",
    panel: "#171717",
    "panel-deep": "#0a0a0a",
  };
  for (const [name, hex] of Object.entries(steps)) assert.equal(dark.get(name), hex, name);
});

test("the accent tokens' dark values are the brand (amber) steps the classes they replaced used", () => {
  const steps: Record<string, string> = {
    "accent-pale": "#fde68a",
    "accent-soft": "#fcd34d",
    accent: "#fbbf24",
    "accent-strong": "#f59e0b",
    "accent-fill-bright": "#fbbf24",
    "accent-fill": "#f59e0b",
    "accent-line-bright": "#fbbf24",
    "accent-line": "#f59e0b",
    "accent-line-deep": "#b45309",
  };
  for (const [name, hex] of Object.entries(steps)) assert.equal(dark.get(name), hex, name);
});

test("the status tokens' dark values are the red and emerald steps the classes they replaced used", () => {
  const steps: Record<string, string> = {
    "danger-soft": "#fca5a5",
    danger: "#f87171",
    "danger-fill-bright": "#f87171",
    "danger-fill": "#ef4444",
    "danger-wash-strong": "#7f1d1d",
    "danger-wash": "#450a0a",
    "danger-line-bright": "#f87171",
    "danger-line": "#ef4444",
    "danger-line-deep": "#7f1d1d",
    "success-soft": "#6ee7b7",
    success: "#34d399",
    "success-fill-bright": "#34d399",
    "success-fill": "#10b981",
    "success-wash": "#022c22",
    "success-line-bright": "#34d399",
    "success-line": "#10b981",
    "success-line-deep": "#064e3b",
  };
  for (const [name, hex] of Object.entries(steps)) assert.equal(dark.get(name), hex, name);
});

test("the mode kinds' dark values are KIND_COLORS, so a name and its icon match", () => {
  const byToken = { "kind-1v1": "1v1", "kind-solo": "Solo", "kind-group": "Group", "kind-puzzle": "Puzzle" } as const;
  for (const [token, kind] of Object.entries(byToken)) assert.equal(dark.get(token), KIND_COLORS[kind], token);
});

test("every token has a light value, and light has no token dark lacks", () => {
  assert.deepEqual(Array.from(light.keys()).sort(), Array.from(dark.keys()).sort());
  assert.ok(dark.size >= 10);
});

test("every token Tailwind's classes use is defined in theme.css", () => {
  const used = Array.from(config.matchAll(/token\("([\w-]+)"\)/g), (m) => m[1]);
  assert.ok(used.length >= 10);
  assert.deepEqual(
    used.filter((name) => !dark.has(name)),
    [],
  );
});
