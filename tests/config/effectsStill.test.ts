// Unless effects are Full, every court and banner holds still (globals.css, "Effects"): the stylesheet pauses
// .fx-hold under <html data-fx> other than "full", and the court art and banner art each carry .fx-hold.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { EFFECTS_ATTR } from "@/domain/progression/effects";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const css = read("src/app/globals.css");

test("the stylesheet pauses courts and banners unless effects are Full, and plays a preview under the pointer", () => {
  const still = `html:not([${EFFECTS_ATTR}="full"]) .fx-hold`;
  assert.ok(
    css.includes(
      `${still},\nhtml:not([${EFFECTS_ATTR}="full"]) .fx-hold * {\n  animation-play-state: paused !important;`,
    ),
  );
  assert.ok(css.includes(`html:not([${EFFECTS_ATTR}="full"]) .fx-preview:hover .fx-hold`));
  assert.ok(css.includes("animation-delay: var(--fx-still) !important;"), "a story holds on its chosen moment");
});

test("the court art, the banner art and every story carry what the stylesheet holds still", () => {
  assert.match(read("src/components/ui/CourtLines.tsx"), /className="fx-hold /);
  assert.match(read("src/components/ui/HeaderBanner.tsx"), /className=\{`fx-hold /);
  assert.match(read("src/components/ui/courtStories/StoryStage.tsx"), /"--fx-still"/);
  assert.match(read("src/components/ui/courtStories/HeatCheckStory.tsx"), /"--fx-still"/);
});
