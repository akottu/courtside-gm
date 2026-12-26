/**
 * Action: a banner drawn at its tier (bannerArt, src/domain/progression/bannerStyles.ts; components/ui/HeaderBanner
 * draws it). Each kind builds up a look at a time, and only tier V moves:
 * - solid: plain, a pale outline, a net of its dark shade, four panels with a shine, the panels and shine moving;
 * - team: diagonal stripes, a split, two jersey stripes at the seam, those with a frame of the third color, the two
 *   stripes moving across;
 * - premium: dots along the top, color blocks, the gradient in strips, a gradient, the colors flowing.
 *
 * Sad path: no banner, or a practice kit's (its tinted band at any tier). Invalid input: a retired, unknown or
 * built-in id.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { BANNERS, bannerArt, PANEL_GAPS } from "@/domain/progression/bannerStyles";
import { NAME_COLORS, outlineTint } from "@/domain/progression/nameColors";
import { kitKey } from "@/domain/progression/practiceKits";

const hexes = (css: string | undefined) => css?.match(/#[0-9A-F]{6}/gi) ?? [];

// ── Happy path ────────────────────────────────────────────────────────────────

test("the banners match the names: the same twelve solids and team colors, and each Premium name's gradient", () => {
  for (const [id, banner] of Object.entries(BANNERS)) {
    if (banner.kind === "kit") continue;
    const name =
      NAME_COLORS[banner.kind === "premium" ? Object.keys(NAME_COLORS).find((k) => k.toLowerCase() === id)! : id];
    assert.deepEqual([banner.label, banner.colors], [name.label, name.colors], id);
  }
  const count = (kind: string) => Object.values(BANNERS).filter((b) => b.kind === kind).length;
  assert.deepEqual([count("solid"), count("team"), count("premium")], [12, 40, 16]);
});

test("a solid (Sky Hook): plain, outlined in a pale tint, a net of its dark shade, then four panels with a shine", () => {
  const [color, dark] = BANNERS.SKY.colors;
  assert.deepEqual(bannerArt("SKY", 1), { background: `linear-gradient(${color},${color})` });
  assert.deepEqual(bannerArt("SKY", 2), {
    background: `linear-gradient(${color},${color})`,
    frame: outlineTint(color),
  });
  const net = bannerArt("SKY", 3)!.background;
  assert.equal(net.match(/repeating-linear-gradient\((45|-45)deg/g)?.length, 2, "lines both ways");
  assert.deepEqual(hexes(net), [dark, dark, color, color]);
  const four = bannerArt("SKY", 4)!;
  assert.ok(four.background.includes(PANEL_GAPS), "four panels");
  assert.ok(four.background.startsWith("linear-gradient(180deg,rgba(255,255,255"), "a shine across the top");
  assert.ok(![1, 2, 3, 4].some((t) => bannerArt("SKY", t as 1)!.motion), "only tier V moves");
});

test("a solid's tier V is its color with the panels and shine moving over it", () => {
  const color = BANNERS.SKY.colors[0];
  assert.deepEqual(bannerArt("SKY", 5), { background: `linear-gradient(${color},${color})`, motion: "panels" });
});

test("a team (Lakers): stripes of two colors, a split, jersey stripes of the third at the seam, then those framed", () => {
  const [gold, purple, white] = BANNERS.LAL.colors;
  assert.deepEqual(hexes(bannerArt("LAL", 1)!.background), [gold, purple]);
  assert.deepEqual(hexes(bannerArt("LAL", 2)!.background), [gold, purple]);
  const three = bannerArt("LAL", 3)!;
  assert.deepEqual(hexes(three.background), [gold, white, gold, white, purple], "two stripes at the seam");
  assert.deepEqual(bannerArt("LAL", 4), { ...three, frame: white }, "tier III with a frame of the third color");
});

test("a team's tier V keeps tier IV's frame and moves its two stripes across the split", () => {
  const [gold, purple, white] = BANNERS.LAL.colors;
  const five = bannerArt("LAL", 5)!;
  assert.deepEqual(
    [hexes(five.background), five.frame, five.motion, five.stripe],
    [[gold, purple], white, "stripes", white],
  );
});

test("a Premium banner (Inferno): dots along the top, color blocks, the gradient in strips, then a gradient", () => {
  const colors = BANNERS.inferno.colors;
  const [red, orange, yellow] = colors;
  const one = bannerArt("inferno", 1)!;
  assert.deepEqual(one.dots, colors);
  assert.equal(hexes(one.background).length, 2, "a dark ground of its own color under them");
  assert.equal(
    bannerArt("inferno", 2)!.background,
    `linear-gradient(90deg,${red} 0% 33.33%,${orange} 33.33% 66.67%,${yellow} 66.67% 100%)`,
  );
  const three = bannerArt("inferno", 3)!.background;
  assert.ok(three.startsWith("repeating-linear-gradient(90deg,transparent 0 22px"), "strips");
  assert.ok(three.endsWith(`linear-gradient(90deg,${red},${orange},${yellow})`));
  assert.deepEqual(bannerArt("inferno", 4), { background: `linear-gradient(115deg,${red},${orange},${yellow})` });
});

test("a Premium banner's tier V flows its colors along, ending on its first so it loops", () => {
  const [red, orange, yellow] = BANNERS.inferno.colors;
  assert.deepEqual(bannerArt("inferno", 5), {
    background: `linear-gradient(90deg,${red},${orange},${yellow},${red})`,
    motion: "flow",
  });
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("no banner chosen draws none", () => {
  assert.equal(bannerArt(undefined, 3), null);
});

test("a practice kit's banner is its tinted band at any tier", () => {
  const kit = kitKey("fog");
  for (const t of [1, 5] as const) assert.deepEqual(bannerArt(kit, t), { background: BANNERS[kit].css });
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("a retired, built, unknown, wrong-case or built-in id draws no banner", () => {
  for (const id of ["band-red", "set-inferno", "mix-blend.red.purple", "arena", "nope", "INFERNO", "toString", ""])
    assert.equal(bannerArt(id, 1), null, id);
});
