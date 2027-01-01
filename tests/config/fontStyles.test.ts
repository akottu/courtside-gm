/**
 * Configuration: text is set in the site's named styles (font-title, font-player, font-money…, tailwind.config.ts),
 * never in a font by name or a style that doesn't exist, so changing a style's font changes it everywhere.
 * Not behavior tests.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { test } from "node:test";
import config from "../../tailwind.config";

/** Tailwind's own font-<weight> classes: not styles. */
const WEIGHTS = new Set(["thin", "extralight", "light", "normal", "medium", "semibold", "bold", "extrabold", "black"]);

function styles(): Set<string> {
  const families = config.theme?.extend?.fontFamily;
  assert.ok(families && typeof families === "object", "tailwind.config.ts has no fontFamily styles");
  return new Set(Object.keys(families));
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(tsx?|css)$/.test(name) ? [path] : [];
  });
}

/** Every font-<x> class in a file that isn't a weight or a known style: "file: font-x". */
function unknownFontClasses(file: string, text: string, known: Set<string>): string[] {
  const found = new Set<string>();
  // Not part of a longer name (--font-titillium-web, a font's CSS variable) or a CSS property (font-size: 12px).
  for (const m of Array.from(text.matchAll(/(?<![\w-])font-(\[|[a-z][a-z0-9-]*)(?![\w-]*\s*:)/g))) {
    const name = m[1];
    if (name === "[") found.add(`${file}: font-[…] (a font by name)`);
    else if (!WEIGHTS.has(name) && !known.has(name)) found.add(`${file}: font-${name}`);
  }
  return Array.from(found);
}

test("config: every font class in src/ is one of the site's styles (tailwind.config.ts) or a weight", () => {
  const known = styles();
  const root = join(process.cwd(), "src");
  const found = sourceFiles(root).flatMap((path) =>
    unknownFontClasses(relative(process.cwd(), path), readFileSync(path, "utf8"), known),
  );
  assert.deepEqual(found, []);
});

test("config: every style names one of the site's fonts (a --font-<name> from src/app/fonts/siteFonts.ts)", () => {
  const families = config.theme?.extend?.fontFamily as Record<string, string[]>;
  const fonts = readFileSync(join(process.cwd(), "src/app/fonts/siteFonts.ts"), "utf8");
  const declared = new Set(Array.from(fonts.matchAll(/variable: "(--font-[a-z-]+)"/g), (m) => m[1]));
  const missing = Object.entries(families).flatMap(([style, stack]) => {
    const variable = /^var\((--font-[a-z-]+)\)$/.exec(stack[0])?.[1];
    return variable && declared.has(variable) ? [] : [`font-${style}: ${stack[0]}`];
  });
  assert.deepEqual(missing, []);
});

test("config: the check catches a font by name, a retired style and a misspelled one (it isn't passing by matching nothing)", () => {
  const known = styles();
  const sample = `<p className="font-mono font-bold">1</p><p className="font-['Inter']">a</p><p className="font-plyer">b</p>
    <p className="font-player font-extrabold" style={{ fontFamily: "var(--font-titillium-web)" }}>c</p>
    <style>.x { font-size: 12px; font-family: serif }</style>`;
  assert.deepEqual(unknownFontClasses("sample.tsx", sample, known), [
    "sample.tsx: font-mono",
    "sample.tsx: font-[…] (a font by name)",
    "sample.tsx: font-plyer",
  ]);
});
