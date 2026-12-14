// A court story's little loops folded into the story's own loop (littleLoops), and lines drawn on piece by piece
// (drawnPieces) and fire shown a frame at a time (fireFrames): src/components/ui/courtStories/storyKit.ts. Both exist so a story's animations never start over
// out of step (which kept the browser's main thread busy); these check the keyframes they write.
import assert from "node:assert/strict";
import { test } from "node:test";
import { drawnPieces, fireFrames, littleLoops, type Cycle } from "@/components/ui/courtStories/storyKit";

const BOB: Cycle = [
  [0, "transform:translateY(0)"],
  [0.5, "transform:translateY(-2px)"],
  [1, "transform:translateY(0)"],
];
const FALL: Cycle = [
  [0, "transform:translateY(0)"],
  [0.5, "transform:translateY(50px)"],
  [1, "transform:translateY(100px)"],
];
/** The keyframes' stops, as [percent, style]. */
const stopsOf = (css: string) =>
  Array.from(css.matchAll(/([\d.]+)%\{([^}]*)\}/g), (m) => [parseFloat(m[1]), m[2]] as const);

// ── Happy ────────────────────────────────────────────────────────────

test("a loop every 0.5s in a 10s story runs 20 turns over the story's loop, starting over only with it", () => {
  const { loop, css } = littleLoops("st1", 10);
  const style = loop("bob", BOB, 0.5);
  assert.match(String(style.animation), /^st1-bob-20-0 10s linear infinite$/);
  const stops = stopsOf(css());
  assert.equal(stops.filter(([, s]) => s.includes("-2px")).length, 20);
  assert.deepEqual(stops[0], [0, "transform:translateY(0)"]);
  assert.deepEqual(stops[stops.length - 1], [100, "transform:translateY(0)"]);
});

test("started half a turn ahead, it starts at its middle stop; a falling loop jumps back to the top each turn", () => {
  const { loop, css } = littleLoops("st2", 2);
  loop("bob", BOB, 1, "linear", 0.5);
  loop("fall", FALL, 1);
  const frames = css();
  const bob = stopsOf(frames.match(/@keyframes st2-bob-2-500\{[^@]*/)![0]);
  assert.deepEqual(bob[0], [0, "transform:translateY(-2px)"]);
  const fall = stopsOf(frames.match(/@keyframes st2-fall-2-0\{[^@]*/)![0]);
  // The first turn ends at the bottom just before 50%, the second starts at the top on 50%.
  const at = (p: number) => fall.filter(([q]) => Math.abs(q - p) < 0.01).map(([, s]) => s);
  assert.deepEqual(at(50), ["transform:translateY(0)"]);
  assert.ok(fall.some(([q, s]) => q < 50 && q > 49.9 && s === "transform:translateY(100px)"));
});

test("a line drawn on over 1s in 4 pieces shows each piece once the line reaches its middle", () => {
  const pieces = drawnPieces(
    [
      [1, "stroke-dashoffset:1"],
      [2, "stroke-dashoffset:0"],
    ],
    4,
  );
  const shownAt = pieces.map((stops) => stops.find(([, css]) => css === "opacity:1")![0]);
  assert.deepEqual(
    shownAt.map((s) => Number(s.toFixed(3))),
    [1.125, 1.375, 1.625, 1.875],
  );
});

test("a fire's three frames take turns: at any moment exactly one is shown, each for a third of the turn", () => {
  const frames = fireFrames(3);
  const opacityAt = (cycle: Cycle, f: number): number => {
    // Stops jump (no easing between a stop and one a hair later), so the last stop at or before f decides.
    const stop = [...cycle].reverse().find(([at]) => at <= f + 1e-9)!;
    return stop[1] === "opacity:1" ? 1 : 0;
  };
  for (const f of [0.05, 0.2, 0.4, 0.6, 0.7, 0.95]) {
    const shown = frames.map((c) => opacityAt(c, f));
    assert.equal(
      shown.reduce((a, b) => a + b, 0),
      1,
      `at ${f}`,
    );
    assert.equal(shown.indexOf(1), Math.floor(f * 3), `at ${f}`);
  }
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a line taken back up hides its far end first, and its fade keeps the line's own opacity", () => {
  const pieces = drawnPieces(
    [
      [0, "stroke-dashoffset:0;opacity:.5"],
      [1, "stroke-dashoffset:1;opacity:.5"],
    ],
    2,
  );
  const hiddenAt = pieces.map((stops) => stops.find(([s, css]) => s > 0 && css === "opacity:0")![0]);
  assert.ok(hiddenAt[1] < hiddenAt[0], "the far piece goes first");
  assert.equal(pieces[0][0][1], "opacity:0.5");
});

// ── Invalid input ────────────────────────────────────────────────────

test("a loop longer than the story's runs once a loop; the same loop asked twice writes its keyframes once", () => {
  const { loop, css } = littleLoops("st3", 2);
  assert.match(String(loop("bob", BOB, 5).animation), /^st3-bob-1-0 /);
  loop("bob", BOB, 5);
  assert.equal(css().match(/@keyframes/g)!.length, 1);
});
