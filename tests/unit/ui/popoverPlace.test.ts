/**
 * Action: placing a player's adjustments list (NetAdjustment's breakdown) beside its number so all of it is on
 * screen. The bug: on a court's left side the list hung off the left edge ("…on's defense (DPOY)" cut off on a
 * phone, Locker Room results, Dec 2026).
 *
 * Happy: room everywhere, it hangs below the number, ending at its right edge. Sad: no room on a side or below,
 * it slides or flips to stay inside. Invalid input: a list wider than the screen still starts at the margin.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { POPOVER_GAP, POPOVER_MARGIN, popoverPlace } from "@/components/ui/popoverPlace";

const PHONE = { width: 390, height: 844 };
const num = (left: number, top: number) => ({ left, right: left + 30, top, bottom: top + 16 });

test("with room, the list hangs just below the number, ending at its right edge", () => {
  const at = num(300, 400);
  assert.deepEqual(popoverPlace(at, { width: 200, height: 60 }, PHONE), {
    left: at.right - 200,
    top: at.bottom + POPOVER_GAP,
  });
});

test("a number near the left edge: the list slides right so its first word is on screen", () => {
  const at = num(70, 400); // Brown's −1.3 on the left of the court
  const { left } = popoverPlace(at, { width: 240, height: 80 }, PHONE);
  assert.equal(left, POPOVER_MARGIN);
});

test("a number near the right edge: the list slides left so its last figure is on screen", () => {
  const at = { left: 380, right: 420, top: 400, bottom: 416 }; // partly off a narrow screen
  const { left } = popoverPlace(at, { width: 200, height: 60 }, PHONE);
  assert.equal(left + 200, PHONE.width - POPOVER_MARGIN);
});

test("no room below: the list flips above the number", () => {
  const at = num(300, 800);
  const { top } = popoverPlace(at, { width: 200, height: 80 }, PHONE);
  assert.equal(top, at.top - 80 - POPOVER_GAP);
});

test("a list wider than the screen starts at the margin, never off the left edge", () => {
  const { left } = popoverPlace(num(200, 400), { width: 500, height: 60 }, PHONE);
  assert.equal(left, POPOVER_MARGIN);
});
