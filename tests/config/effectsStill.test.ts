// Unless effects are Full, every banner holds still (globals.css, "Effects"): the stylesheet pauses .fx-hold under
// <html data-fx> other than "full", and the banner art carries .fx-hold. Courts don't move at any tier.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { EFFECTS_ATTR } from "@/domain/progression/effects";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const css = read("src/app/globals.css");

test("the stylesheet pauses banners unless effects are Full, and plays a preview under the pointer", () => {
  const still = `html:not([${EFFECTS_ATTR}="full"]) .fx-hold`;
  assert.ok(
    css.includes(
      `${still},\nhtml:not([${EFFECTS_ATTR}="full"]) .fx-hold * {\n  animation-play-state: paused !important;`,
    ),
  );
  assert.ok(css.includes(`html:not([${EFFECTS_ATTR}="full"]) .fx-preview:hover .fx-hold`));
});

test("the banner art carries what the stylesheet holds still, and the court art has nothing to hold", () => {
  assert.match(read("src/components/ui/HeaderBanner.tsx"), /className=\{`fx-hold /);
  assert.doesNotMatch(read("src/components/ui/CourtArt.tsx"), /animation|animate-|fx-hold/);
});
