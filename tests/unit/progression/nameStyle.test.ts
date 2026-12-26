/**
 * Action: a GM's name drawn in their name color at its tier (nameStyle, src/domain/progression/nameColors.ts;
 * used through NameText everywhere a name shows). Each kind builds up a look at a time, and only tier V moves:
 * - solid: plain, outline (a pale tint), net (a crosshatch of its dark shade), shine, the shine moving down;
 * - team: (letters alternating two colors: nameLetters), a diagonal split, the split with jersey stripes in the
 *   third color, diagonal thirds, the thirds sliding;
 * - premium: (letter by letter: nameLetters), a sliced gradient, a diagonal gradient, the gradient with a shine,
 *   sliding.
 *
 * Sad path: no color gives no style. Invalid input: an unknown, wrong-case or built-in id.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { NAME_COLORS, nameStyle, outlineTint } from "@/domain/progression/nameColors";
import { kitKey } from "@/domain/progression/practiceKits";

const CLIP = { WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" };
const moves = (s: object) => "animation" in s;
const hexes = (s: { backgroundImage?: unknown }) => String(s.backgroundImage ?? "").match(/#[0-9A-F]{6}/gi) ?? [];

// ── Happy path ────────────────────────────────────────────────────────────────

test("a practice kit's name is its plain color at any tier", () => {
  const kit = kitKey("fog");
  assert.deepEqual(nameStyle(kit), { color: NAME_COLORS[kit].colors[0] });
  assert.deepEqual(nameStyle(kit, 5), { color: NAME_COLORS[kit].colors[0] });
});

test("a solid (Sky Hook): plain, then an outline in a pale tint, then a net of its dark shade, then a shine", () => {
  const [color, dark] = NAME_COLORS.SKY.colors;
  assert.deepEqual(nameStyle("SKY", 1), { color });
  const two = nameStyle("SKY", 2);
  assert.equal(two.color, color);
  assert.equal(String(two.filter).split("drop-shadow").length - 1, 4, "an outline all round");
  assert.ok(String(two.filter).includes(outlineTint(color)), "the pale tint, which shows on the dark page");
  const three = nameStyle("SKY", 3);
  assert.equal(String(three.backgroundImage).match(/repeating-linear-gradient\((45|-45)deg,/g)?.length, 2, "both ways");
  assert.deepEqual(hexes(three), [dark, dark, color, color], "dark lines over the name's own color");
  assert.ok(String(three.backgroundImage).includes(`${dark} 0 1px,transparent 1px 4px`), "a pixel wide, four apart");
  const four = nameStyle("SKY", 4);
  assert.ok(String(four.backgroundImage).startsWith("linear-gradient(180deg,rgba(255,255,255,.55) 0 28%"));
  assert.deepEqual(hexes(four), [color, color], "light laid over the name's own color");
  for (const s of [three, four]) assert.equal(s.color, "transparent");
  assert.ok(![1, 2, 3, 4].some((t) => moves(nameStyle("SKY", t as 1))), "only tier V moves");
});

test("a solid's tier V is a band of light moving slowly down through its own color", () => {
  const five = nameStyle("SKY", 5);
  assert.equal(five.animation, "cosmetic-name-drop 7s ease-in-out infinite");
  assert.equal(five.backgroundSize, "100% 300%,100% 100%");
  assert.deepEqual(hexes(five), [NAME_COLORS.SKY.colors[0], NAME_COLORS.SKY.colors[0]]);
});

test("a team (Lakers): split diagonally at II, jersey stripes in the third color at III, diagonal thirds at IV", () => {
  const [gold, purple, white] = NAME_COLORS.LAL.colors;
  assert.deepEqual(nameStyle("LAL", 2), {
    backgroundImage: `linear-gradient(115deg,${gold} 0 52%,${purple} 52% 100%)`,
    ...CLIP,
  });
  assert.deepEqual(
    hexes(nameStyle("LAL", 3)),
    [white, white, gold, purple],
    "both stripes the third color, over the split",
  );
  assert.deepEqual(nameStyle("LAL", 4), {
    backgroundImage: `linear-gradient(115deg,${gold} 0% 33.33%,${purple} 33.33% 66.67%,${white} 66.67% 100%)`,
    ...CLIP,
  });
  assert.ok(![2, 3, 4].some((t) => moves(nameStyle("LAL", t as 2))), "only tier V moves");
});

test("a team's tier V slides its thirds along, twice over so they loop without a seam", () => {
  const [gold, purple, white] = NAME_COLORS.LAL.colors;
  const five = nameStyle("LAL", 5);
  assert.deepEqual(hexes(five), [gold, purple, white, gold, purple, white]);
  assert.equal(five.backgroundSize, "200% 100%");
  assert.equal(five.animation, "cosmetic-name-slide 8s linear infinite");
});

test("no team name has black in it, nor any color too dark to read on the page", () => {
  const lum = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  for (const [id, n] of Object.entries(NAME_COLORS))
    if (n.kind === "team") {
      assert.equal(n.colors.length, 3, id);
      for (const c of n.colors) assert.ok(lum(c) > 0.12, `${n.label}: ${c}`);
    }
});

test("a Premium name (Inferno): its gradient sliced into segments at II, diagonal at III, with a shine at IV", () => {
  const [red, orange, yellow] = NAME_COLORS.inferno.colors;
  const two = nameStyle("inferno", 2);
  assert.equal(two.backgroundImage, `linear-gradient(90deg,${red},${orange},${yellow})`);
  assert.equal(two.WebkitMaskImage, "repeating-linear-gradient(90deg,#000 0 4px,transparent 4px 5.25px)");
  assert.equal(two.maskImage, two.WebkitMaskImage);
  assert.deepEqual(nameStyle("inferno", 3), {
    backgroundImage: `linear-gradient(115deg,${red},${orange},${yellow})`,
    ...CLIP,
  });
  const four = nameStyle("inferno", 4);
  assert.ok(String(four.backgroundImage).startsWith("linear-gradient(180deg,rgba(255,255,255,.55) 0 28%"), "a shine");
  assert.ok(String(four.backgroundImage).endsWith(`linear-gradient(115deg,${red},${orange},${yellow})`));
  assert.ok(![2, 3, 4].some((t) => moves(nameStyle("inferno", t as 2))), "only tier V moves");
});

test("a Premium name's tier V slides its gradient along, ending on its first color so it loops", () => {
  const [red, orange, yellow] = NAME_COLORS.inferno.colors;
  const five = nameStyle("inferno", 5);
  assert.equal(five.backgroundImage, `linear-gradient(90deg,${red},${orange},${yellow},${red})`);
  assert.equal(five.backgroundSize, "200% 100%");
  assert.equal(five.animation, "cosmetic-name-slide 8s linear infinite");
});

test("one style can't color each letter, so a Premium or team name's tier I is its first color (NameText does the rest)", () => {
  assert.deepEqual(nameStyle("PRISM", 1), { color: NAME_COLORS.PRISM.colors[0] });
  assert.deepEqual(nameStyle("LAL", 1), { color: NAME_COLORS.LAL.colors[0] });
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("no color chosen gives no style", () => {
  assert.deepEqual(nameStyle(undefined, 3), {});
  assert.deepEqual(nameStyle(""), {});
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("an unknown, retired, wrong-case or built-in id gives no style", () => {
  for (const id of ["NOPE", "BLAZE", "voltage", "lal", "toString", "constructor"])
    assert.deepEqual(nameStyle(id, 2), {}, id);
});
