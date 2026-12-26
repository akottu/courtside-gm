/**
 * Action: an avatar ring drawn at its tier (ringArt, src/domain/progression/ringStyles.ts; components/ui/Avatar
 * draws its layers). Each kind builds up a look at a time, and only tier V moves:
 * - solid: plain, outlined, net, a shine, the shine circling;
 * - team: alternating panels, a split, the split with a stripe of the third color round it, thirds, the thirds turning;
 * - premium: beads, a segmented gradient, a gradient, the gradient with a shine, the colors turning.
 * The fine details (an outline's edges, a net's lines, a segmented gradient's gaps) stay a pixel or more at any size.
 *
 * Sad path: no ring, or a practice kit's (one plain color at any tier). Invalid input: a retired, unknown or
 * built-in id.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { RINGS, ringArt, type RingArt } from "@/domain/progression/ringStyles";
import { NAME_COLORS, outlineTint } from "@/domain/progression/nameColors";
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

test("a solid (Sky Hook): plain, then outlined in a pale tint, then a net of its dark shade, then a shine", () => {
  const [color, dark] = RINGS.SKY.colors;
  assert.deepEqual(ringArt("SKY", 1), { layers: [{ background: color }] });
  const two = ringArt("SKY", 2, 44)!;
  assert.deepEqual(
    two.layers.map((l) => l.background),
    [outlineTint(color), color],
  );
  assert.deepEqual(two.layers[1].band, [0.25, 0.75], "a pixel of tint each side of a 4px band");
  const net = ringArt("SKY", 3)!;
  assert.equal(net.layers[0].background, color);
  assert.equal((net.layers[1].background.match(/repeating-linear-gradient/g) ?? []).length, 2, "lines both ways");
  assert.ok(net.layers[1].background.includes(`${dark} 0 max(1px,`), "lines never under a pixel");
  const four = ringArt("SKY", 4)!;
  assert.deepEqual([four.layers[0].background, four.layers[1].light, four.layers[1].spin], [color, true, undefined]);
  assert.ok(![1, 2, 3, 4].some((t) => moves(ringArt("SKY", t as 1))), "only tier V moves");
});

test("a solid's tier V is its plain color with the shine circling it", () => {
  const five = ringArt("SKY", 5)!;
  assert.equal(five.layers[0].background, RINGS.SKY.colors[0]);
  assert.deepEqual([five.layers[1].spin, five.layers[1].light], ["cw", true]);
});

test("a small ring's outline is still a pixel each side: a third of its 3px band", () => {
  const [from, to] = ringArt("SKY", 2, 20)!.layers[1].band!;
  assert.ok(Math.abs(from - 1 / 3) < 1e-9 && Math.abs(to - 2 / 3) < 1e-9, `${from} ${to}`);
});

test("a team (Lakers): panels of two colors, a split, a stripe of the third round the split, then thirds", () => {
  const [gold, purple, white] = RINGS.LAL.colors;
  assert.deepEqual(hexes(ringArt("LAL", 1)), [gold, purple]);
  assert.deepEqual(hexes(ringArt("LAL", 2)), [gold, purple]);
  const three = ringArt("LAL", 3)!;
  assert.deepEqual(hexes(three), [gold, purple, white]);
  assert.deepEqual(three.layers[1].band, [1 / 3, 2 / 3], "the stripe round the middle of the band");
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

test("a Premium ring (Inferno): beads at I, a segmented gradient at II, a gradient at III, the gradient with a shine at IV", () => {
  const colors = RINGS.inferno.colors;
  assert.deepEqual(ringArt("inferno", 1), { layers: [], beads: colors });
  const two = ringArt("inferno", 2, 44)!;
  assert.match(
    two.layers[0].mask!,
    /^repeating-conic-gradient\(#000 0 26\.74deg,transparent 26\.74deg 30deg\)$/,
    "12 segments",
  );
  assert.deepEqual(hexes(two), [...colors, colors[0]], "a gradient that loops round");
  assert.deepEqual(ringArt("inferno", 3), { layers: [{ background: two.layers[0].background }] });
  const four = ringArt("inferno", 4)!;
  assert.deepEqual([four.layers[0].background, four.layers[1].light], [two.layers[0].background, true]);
  assert.ok(![1, 2, 3, 4].some((t) => moves(ringArt("inferno", t as 1))), "only tier V moves");
});

test("a small ring's segments have wider gaps, so they still show (at least a pixel and a quarter at the edge)", () => {
  const gap = (size: number) =>
    30 - Number(/transparent ([\d.]+)deg/.exec(ringArt("inferno", 2, size)!.layers[0].mask!)![1]);
  assert.ok(gap(20) > gap(44), `${gap(20)}deg at 20px, ${gap(44)}deg at 44px`);
  assert.ok((gap(20) / 360) * Math.PI * 20 >= 1.249);
  assert.equal(gap(200), 3, "never under a tenth of a segment");
});

test("a Premium ring's tier V turns its colors round, with no shine", () => {
  const five = ringArt("inferno", 5)!;
  assert.deepEqual(
    five.layers.map((l) => [l.spin, l.light]),
    [["cw", undefined]],
  );
});

test("no ring's art is black", () => {
  for (const id of Object.keys(RINGS))
    for (const t of [1, 2, 3, 4, 5] as const) {
      const art = ringArt(id, t)!;
      const all = [...hexes(art), ...(art.beads ?? [])];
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
