/**
 * Configuration: the kit's lint rule (react-standards §12) in .eslintrc.json. Outside src/components/kit and ui/, no
 * string sets a font role or a text size; the files that still do are listed, and the list only shrinks. Not
 * behavior tests.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import {
  handStyledStrings,
  inKitRuleScope,
  kitExceptionFiles,
  kitRuleFonts,
  kitRuleRegex,
} from "../../scripts/measures/kitClasses";

const ROOT = process.cwd();
const eslintrc = readFileSync(join(ROOT, ".eslintrc.json"), "utf8");

test("config: the rule refuses every font role tailwind.config.ts defines, and no other", () => {
  const config = readFileSync(join(ROOT, "tailwind.config.ts"), "utf8");
  const block = config.slice(config.indexOf("fontFamily: {"), config.indexOf("fontSize:"));
  const defined = Array.from(block.matchAll(/^\s+(\w+): font\(/gm), (m) => m[1]).sort();
  assert.ok(defined.length > 10, "read the font roles from tailwind.config.ts");
  assert.deepEqual(kitRuleFonts(eslintrc).sort(), defined);
});

test("config: every file on the kit's exceptions list exists, is in the rule's scope and still sets a font or a size", () => {
  const re = kitRuleRegex(eslintrc);
  const stale = kitExceptionFiles(eslintrc).filter(
    (f) =>
      !existsSync(join(ROOT, f)) ||
      !inKitRuleScope(f) ||
      handStyledStrings(f, readFileSync(join(ROOT, f), "utf8"), re) === 0,
  );
  assert.deepEqual(stale, [], "these files no longer set a font or size themselves: remove them from the list");
});

test("config: the rule's pattern catches font roles and sizes in any class string, and leaves other text alone", () => {
  const re = kitRuleRegex(eslintrc);
  const caught = ["font-label text-xs", "md:text-lg", "flex !font-money", "text-[15px] leading-none", "text-2xs"];
  const passed = ["text-neutral-400 flex", "text-[#fff]", "font-bold tracking-wide", "Text small print", "fontsize"];
  assert.deepEqual(
    caught.filter((s) => !re.test(s)),
    [],
  );
  assert.deepEqual(
    passed.filter((s) => re.test(s)),
    [],
  );
});

test("config: strings are counted in literals and in each part of a template, once each", () => {
  const re = kitRuleRegex(eslintrc);
  const code =
    'const a = "font-label"; const b = `flex ${x} text-xs ${y} gap-2`; const c = <p className="text-sm">x</p>;';
  assert.equal(handStyledStrings("src/components/x/X.tsx", code, re), 3);
});

test("config: the rule covers components and pages, but not the kit itself or ui/ while it moves into the kit", () => {
  const paths = [
    "src/components/draft/SeatCard.tsx",
    "src/app/(site)/page.tsx",
    "src/components/kit/Eyebrow.tsx",
    "src/components/ui/Modal.tsx",
    "src/domain/rng.ts",
  ];
  assert.deepEqual(paths.filter(inKitRuleScope), ["src/components/draft/SeatCard.tsx", "src/app/(site)/page.tsx"]);
});
