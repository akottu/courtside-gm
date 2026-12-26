/**
 * Action: an avatar ring drawn at its tier (ringArt, src/domain/progression/ringStyles.ts; components/ui/Avatar
 * draws its layers). Each kind builds up a look at a time, and only tier V moves:
 * - solid: plain, outlined, net, four quadrants with a shine, the quadrants turning left as the shine circles right;
 * - team: alternating panels, a split, a thin border of the third color between the halves, thirds, the thirds turning;
 * - premium: beads, segments each one solid color, the gradient in segments, a gradient, the colors turning.
 * The fine details (an outline's edges, a net's lines, a segmented gradient's gaps) stay a pixel or more at any size.
 *
 * Sad path: no ring, or a practice kit's (one plain color at any tier). Invalid input: a retired, unknown or
 * built-in id.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { RINGS, ringArt, segments, type RingArt } from "@/domain/progression/ringStyles";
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

test("a solid (Sky Hook): plain, outlined in a pale tint, a net of its dark shade, then four quadrants with a shine", () => {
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
  const four = ringArt("SKY", 4, 44)!;
  assert.deepEqual(
    four.layers.map((l) => [l.background === color, l.mask, !!l.light, l.spin]),
    [
      [true, segments(4, 44), false, undefined],
      [false, segments(4, 44), true, undefined],
    ],
    "the color and its shine both cut into the same four quadrants, held still",
  );
  assert.ok(![1, 2, 3, 4].some((t) => moves(ringArt("SKY", t as 1))), "only tier V moves");
});

test("a solid's tier V turns its quadrants left while the shine circles right", () => {
  const five = ringArt("SKY", 5, 44)!;
  assert.deepEqual(
    five.layers.map((l) => [l.mask, l.spin, !!l.light]),
    [
      [segments(4, 44), "ccw", false],
      [undefined, "cw", true],
    ],
  );
});

test("a small ring's outline is still a pixel each side: a third of its 3px band", () => {
  const [from, to] = ringArt("SKY", 2, 20)!.layers[1].band!;
  assert.ok(Math.abs(from - 1 / 3) < 1e-9 && Math.abs(to - 2 / 3) < 1e-9, `${from} ${to}`);
});

test("a team (Lakers): panels of two colors, a split, a thin border of the third where the halves meet, then thirds", () => {
  const [gold, purple, white] = RINGS.LAL.colors;
  assert.deepEqual(hexes(ringArt("LAL", 1)), [gold, purple]);
  assert.deepEqual(hexes(ringArt("LAL", 2)), [gold, purple]);
  const three = ringArt("LAL", 3, 44)!;
  assert.deepEqual(hexes(three), [gold, purple, white, white], "a border at each of the two seams");
  assert.equal(three.layers[1].band, undefined, "across the whole band, not a stripe round it");
  assert.deepEqual(hexes(ringArt("LAL", 4)), [gold, purple, white]);
  assert.ok(![1, 2, 3, 4].some((t) => moves(ringArt("LAL", t as 1))), "only tier V moves");
});

test("a small ring's borders between the halves are wider in degrees, so they're still a pixel and a half", () => {
  const width = (size: number) =>
    Number(/ 0 ([\d.]+)deg,transparent/.exec(ringArt("LAL", 3, size)!.layers[1].background)![1]);
  assert.ok(width(20) > width(44));
  assert.ok((width(20) / 360) * Math.PI * 20 >= 1.49);
});

test("a team's tier V turns its thirds", () => {
  const five = ringArt("LAL", 5)!;
  assert.deepEqual(
    five.layers.map((l) => l.background),
    ringArt("LAL", 4)!.layers.map((l) => l.background),
  );
  assert.equal(five.layers[0].spin, "cw");
});

test("a Premium ring (Inferno): beads, solid-color segments, the gradient in segments, then a gradient", () => {
  const colors = RINGS.inferno.colors;
  const [red, orange, yellow] = colors;
  assert.deepEqual(ringArt("inferno", 1), { layers: [], beads: colors });
  const two = ringArt("inferno", 2, 44)!;
  assert.equal(two.layers[0].mask, segments(12, 44), "twelve segments");
  assert.deepEqual(
    hexes(two),
    Array.from({ length: 12 }, (_, i) => [red, orange, yellow][i % 3]),
    "each one color, in turn",
  );
  const three = ringArt("inferno", 3, 44)!;
  assert.deepEqual([hexes(three), three.layers[0].mask], [[red, orange, yellow, red], segments(12, 44)]);
  assert.deepEqual(ringArt("inferno", 4), { layers: [{ background: three.layers[0].background }] });
  assert.ok(![1, 2, 3, 4].some((t) => moves(ringArt("inferno", t as 1))), "only tier V moves");
});

test("a five-color gradient (Prism) has ten segments, twice through its colors", () => {
  assert.equal(ringArt("prism", 2, 44)!.layers[0].mask, segments(10, 44));
  assert.equal(hexes(ringArt("prism", 2, 44)).length, 10);
});

test("segments keep a gap of a pixel and a quarter at the ring's edge, never under a tenth of a segment", () => {
  const gap = (n: number, size: number) => {
    const [, end, step] = /#000 0 ([\d.]+)deg,transparent [\d.]+deg ([\d.]+)deg/.exec(segments(n, size))!.map(Number);
    return step - end;
  };
  assert.ok((gap(12, 20) / 360) * Math.PI * 20 >= 1.249, "at 20px");
  assert.ok(gap(12, 20) > gap(12, 44), "wider in degrees on a small ring");
  assert.ok(Math.abs(gap(12, 400) - 3) < 0.01, "a tenth of a segment on a big one");
  assert.ok(Math.abs(gap(4, 400) - 9) < 0.01);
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
