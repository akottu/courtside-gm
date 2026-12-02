/**
 * Action: a GM's name drawn in their chosen color (nameStyle, used by GmLabel,
 * the activity rows, AvatarPicker and the achievement toasts): a plain color,
 * or a gradient clipped to the text.
 *
 * Sad path: no color chosen gives no style. Invalid input: an unknown id.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { NAME_COLORS, nameStyle } from "@/domain/progression/cosmetics";

const plain = Object.keys(NAME_COLORS).find((id) => !NAME_COLORS[id].gradient)!;
const gradient = Object.keys(NAME_COLORS).find((id) => NAME_COLORS[id].gradient)!;

// ── Happy path ────────────────────────────────────────────────────────────────

test("a plain name color colors the text", () => {
  assert.deepEqual(nameStyle(plain), { color: NAME_COLORS[plain].css });
});

test("a gradient name color paints the gradient through the text, which is made transparent", () => {
  assert.deepEqual(nameStyle(gradient), {
    backgroundImage: NAME_COLORS[gradient].css,
    WebkitBackgroundClip: "text",
    backgroundClip: "text",
    color: "transparent",
  });
});

test("a franchise color is a gradient through the text", () => {
  assert.equal(nameStyle("LAL").color, "transparent");
  assert.match(String(nameStyle("LAL").backgroundImage), /^linear-gradient\(/);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("no color chosen gives no style", () => {
  assert.deepEqual(nameStyle(undefined), {});
  assert.deepEqual(nameStyle(""), {});
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("an unknown or wrong-case color id gives no style", () => {
  assert.deepEqual(nameStyle("NOPE"), {});
  assert.deepEqual(nameStyle("lal"), {});
});
