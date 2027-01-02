// Counting colours written into UI code instead of taken from the kit's tokens (scripts/measures/hardCodedColors):
// palette classes, hex values and colour functions in strings count once each; token classes, comments and words
// that merely look like colours don't; share images and the kit itself are out of scope.
import assert from "node:assert/strict";
import { test } from "node:test";
import { hardCodedColors, inColorScope } from "../../../scripts/measures/hardCodedColors";

const count = (text: string, path = "src/components/x/Thing.tsx") => hardCodedColors(path, text);

test("each palette class, hex value and colour function in a string counts once", () => {
  assert.equal(count(`const a = "text-neutral-400 bg-white/5 border-brand-500 hover:text-white";`), 4);
  assert.equal(count(`const a = { color: "#f59e0b", background: "rgba(0,0,0,.5)" };`), 2);
  assert.equal(count('const a = `ring-2 ring-amber-400 ${on ? "bg-black" : "bg-surface"}`;'), 2);
  assert.equal(count(`const a = <p className="text-rose-300">Hi</p>;`), 1);
  assert.equal(count(`const a = "border-t-neutral-800 from-sky-500 to-brand-600";`), 3);
});

test("token classes, comments and look-alike words don't count", () => {
  assert.equal(count(`const a = "bg-surface text-kind-solo bg-background/90 text-xs";`), 0);
  assert.equal(
    count(`const a = "bg-brand-tint bg-brand-selected/60 text-ink-muted border-line bg-accent-fill/10";`),
    0,
  );
  assert.equal(count(`// text-neutral-400 and #121212 in a comment\nconst a = 1;`), 0);
  assert.equal(count(`const a = "white black purple-and-gold #1 issue text-whitespace";`), 0);
});

test("the scope is UI code outside the kit, without the API or share images", () => {
  assert.equal(inColorScope("src/components/play/NewGame.tsx"), true);
  assert.equal(inColorScope("src/app/(site)/pools/page.tsx"), true);
  assert.equal(inColorScope("src/components/ui/Court.tsx"), true);
  for (const p of [
    "src/components/kit/ModeName.tsx",
    "src/app/api/games/route.ts",
    "src/app/match/[id]/opengraph-image.tsx",
    "src/app/group/[id]/twitter-image.tsx",
    "src/app/_shared/shareCard.tsx",
    "src/app/og/home/route.tsx",
    "src/domain/players/teamColors.ts",
    "src/app/globals.css",
  ])
    assert.equal(inColorScope(p), false, p);
});
