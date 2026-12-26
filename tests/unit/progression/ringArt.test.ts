/**
 * Action: an avatar ring drawn at its tier (ringArt, src/domain/progression/ringStyles.ts; components/ui/Avatar
 * draws its layers). Each kind builds up a look at a time, and only tier V moves:
 * - solid: plain, rope, net, a triple ring, a shine circling it;
 * - team: alternating panels, a split, the split piped in the third color, thirds, the thirds turning;
 * - premium: beads, a segmented gradient, a gradient, a double ring, the two rings turning opposite ways.
 *
 * Sad path: no ring, or a practice kit's (one plain color at any tier). Invalid input: a retired, unknown or
 * built-in id.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { RINGS, ringArt, type RingArt } from "@/domain/progression/ringStyles";
import { NAME_COLORS } from "@/domain/progression/nameColors";
import { kitKey } from "@/domain/progression/practiceKits";

const moves = (art: RingArt | null) => !!art?.layers.some((l) => l.spin);
const hexes = (art: RingArt | null) =>
  (art?.layers.map((l) => l.background).join(" ") ?? "").match(/#[0-9A-F]{6}/gi) ?? [];

// ── Happy path ────────────────────────────────────────────────────────────────

test("the rings match the names: the same twelve solids and team colors, and each Premium name's gradient", () => {
  for (const [id, ring] of Object.entries(RINGS)) {
    if (ring.kind === "kit") continue;
    const name =
      NAME_COLORS[ring.kind === "premium" ? Object.keys(NAME_COLORS).find((k) => k.toLowerCase() === id)! : id];
    assert.deepEqual([ring.label, ring.colors], [name.label, name.colors], id);
  }
  const count = (kind: string) => Object.values(RINGS).filter((r) => r.kind === kind).length;
  assert.deepEqual([count("solid"), count("team"), count("premium")], [12, 40, 16]);
});

test("a solid (Sky Hook): plain, then a rope on its dark shade, then a net of its dark shade, then three thin rings", () => {
  const [color, dark] = RINGS.SKY.colors;
  assert.deepEqual(ringArt("SKY", 1), { layers: [{ background: color }] });
  assert.deepEqual(ringArt("SKY", 2), { layers: [{ background: dark }], rope: [color, dark] });
  const net = ringArt("SKY", 3)!;
  assert.equal(net.layers[0].background, color);
  assert.equal((net.layers[1].background.match(/repeating-linear-gradient/g) ?? []).length, 2, "lines both ways");
  const triple = ringArt("SKY", 4)!;
  assert.deepEqual(
    triple.layers.map((l) => [l.background, l.band]),
    [
      [dark, undefined],
      [color, [0, 0.26]],
      [color, [0.37, 0.63]],
      [color, [0.74, 1]],
    ],
  );
  assert.ok(![1, 2, 3, 4].some((t) => moves(ringArt("SKY", t as 1))), "only tier V moves");
});

test("a solid's tier V is its plain color with a light circling it", () => {
  const five = ringArt("SKY", 5)!;
  assert.equal(five.layers[0].background, RINGS.SKY.colors[0]);
  assert.deepEqual([five.layers[1].spin, five.layers[1].light], ["cw", true]);
  assert.equal(five.rope, undefined, "the rope doesn't stay on");
});

test("a team (Lakers): panels of two colors, a split, the split piped in the third, then thirds", () => {
  const [gold, purple, white] = RINGS.LAL.colors;
  assert.deepEqual(hexes(ringArt("LAL", 1)), [gold, purple]);
  assert.deepEqual(hexes(ringArt("LAL", 2)), [gold, purple]);
  assert.deepEqual(hexes(ringArt("LAL", 3)), [white, gold, white, purple, white], "a pipe at each seam");
  assert.deepEqual(hexes(ringArt("LAL", 4)), [gold, purple, white]);
  assert.ok(![1, 2, 3, 4].some((t) => moves(ringArt("LAL", t as 1))), "only tier V moves");
});

test("a team's tier V turns its thirds", () => {
  const five = ringArt("LAL", 5)!;
  assert.deepEqual(
    five.layers.map((l) => l.background),
    ringArt("LAL", 4)!.layers.map((l) => l.background),
  );
  assert.equal(five.layers[0].spin, "cw");
});

test("a Premium ring (Inferno): beads at I, a segmented gradient at II, a gradient at III, a double ring at IV", () => {
  const colors = RINGS.inferno.colors;
  assert.deepEqual(ringArt("inferno", 1), { layers: [], beads: colors });
  const two = ringArt("inferno", 2)!;
  assert.ok(two.layers[0].mask?.includes("transparent"), "gaps between the segments");
  assert.deepEqual(hexes(two), [...colors, colors[0]], "a gradient that loops round");
  assert.deepEqual(ringArt("inferno", 3), { layers: [{ background: two.layers[0].background }] });
  const four = ringArt("inferno", 4)!;
  assert.deepEqual(
    four.layers.map((l) => l.band),
    [
      [0, 0.44],
      [0.56, 1],
    ],
    "two rings, a gap between",
  );
  assert.ok(four.layers[0].background.startsWith("conic-gradient(from 180deg"), "the inner one half way round");
  assert.ok(![1, 2, 3, 4].some((t) => moves(ringArt("inferno", t as 1))), "only tier V moves");
});

test("a Premium ring's tier V turns its two rings opposite ways", () => {
  assert.deepEqual(
    ringArt("inferno", 5)!.layers.map((l) => l.spin),
    ["ccw", "cw"],
  );
});

test("no ring's art is black", () => {
  for (const id of Object.keys(RINGS))
    for (const t of [1, 2, 3, 4, 5] as const) {
      const art = ringArt(id, t)!;
      const all = [...hexes(art), ...(art.beads ?? []), ...(art.rope ?? [])];
      assert.ok(!all.some((h) => /^#(0[0-9A-F]){3}$/i.test(h)), `${id} ${t}`);
    }
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("no ring chosen draws none", () => {
  assert.equal(ringArt(undefined, 3), null);
});

test("a practice kit's ring is its plain color at any tier", () => {
  const kit = kitKey("fog");
  for (const t of [1, 5] as const)
    assert.deepEqual(ringArt(kit, t), { layers: [{ background: RINGS[kit].colors[0] }] });
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("a retired, unknown, wrong-case or built-in id draws no ring", () => {
  for (const id of ["cherry", "red-solid", "championship", "nope", "INFERNO", "toString", "constructor", ""])
    assert.equal(ringArt(id, 1), null, id);
});
