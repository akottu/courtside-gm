/**
 * Action: pairing the home page's event cards, so a row's two Standings open together on a wide screen. The bug:
 * after the cards were reordered (Daily Draft beside Weekly Mode, Weekly Challenge beside Monthly Franchise), the
 * pairs were still the old ones, so a card opened the standings of the card below it (Jan 2027).
 *
 * Happy: all four cards shown, each pairs with the card beside it. Sad: the weekly cards hidden (no accounts), the
 * Daily Draft pairs with the Franchise beside it. Invalid input: an odd count or none leaves the last card alone.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { standingsPartners } from "@/components/home/standingsPartners";

test("with all four cards shown, each card pairs with the one beside it in its row", () => {
  assert.deepEqual(standingsPartners(["daily", "mode", "weekly", "franchise"]), {
    daily: "mode",
    mode: "daily",
    weekly: "franchise",
    franchise: "weekly",
  });
});

test("with the weekly cards hidden, the Daily Draft pairs with the Franchise, which now sits beside it", () => {
  assert.deepEqual(standingsPartners(["daily", "franchise"]), { daily: "franchise", franchise: "daily" });
});

test("a card alone at the end of an odd count, or no cards at all, has no partner", () => {
  assert.deepEqual(standingsPartners(["daily", "mode", "franchise"]), { daily: "mode", mode: "daily" });
  assert.deepEqual(standingsPartners([]), {});
});
