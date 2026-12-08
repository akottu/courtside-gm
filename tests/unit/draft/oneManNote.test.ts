// One-Man Show's chip on each roster row (oneManNote, src/components/draft/oneManNote.ts):
// the side's star (best player once position fit counts) reads ⭐ ×2, everyone else ×0.5.
import assert from "node:assert/strict";
import { test } from "node:test";
import { oneManNote } from "@/components/draft/oneManNote";
import { ONE_MAN_REST_WEIGHT, ONE_MAN_STAR_WEIGHT } from "@/domain/modes/oneManShow";
import { getPool } from "@/domain/players/pools";
import type { Roster } from "@/domain/types";

const [a, b, c] = [...getPool("hall-of-fame")].sort((x, y) => y.rating - x.rating);
const entry = (player: typeof a) => ({ player, paid: 1, userBid: 1, cpuBid: 0 });

// ── Happy ───────────────────────────────────────────────────────────

test("the best player is the star at ×2 and the rest count ×0.5", () => {
  const roster: Roster = [null, null, null, null, null];
  roster[0] = { ...entry(c) };
  roster[4] = { ...entry(a) };
  roster[2] = { ...entry(b) };
  const fits = [0, 2, 4].map((i) => oneManNote(roster, i)!);
  const star = fits.filter((n) => n.tone === "star");
  assert.equal(star.length, 1);
  assert.equal(star[0].text, `⭐ ×${ONE_MAN_STAR_WEIGHT}`);
  assert.ok(fits.filter((n) => n.tone !== "star").every((n) => n.text === `×${ONE_MAN_REST_WEIGHT}`));
});

// ── Sad ─────────────────────────────────────────────────────────────

test("an open slot has no chip", () => {
  const roster: Roster = [entry(a), null, null, null, null];
  assert.equal(oneManNote(roster, 1), undefined);
});

test("a lone player is the star", () => {
  const roster: Roster = [null, null, entry(b), null, null];
  assert.equal(oneManNote(roster, 2)!.tone, "star");
});

// ── Invalid input ───────────────────────────────────────────────────

test("a slot past the roster has no chip", () => {
  const roster: Roster = [entry(a), null, null, null, null];
  assert.equal(oneManNote(roster, 9), undefined);
});
