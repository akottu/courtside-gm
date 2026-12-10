/**
 * Action: a player claimed off the Franchise board becomes a row in the admin
 * Recent activity feed (toFranchiseActivity in src/domain/site/activityFeed.ts):
 * who signed whom, for how much, linking to the Franchise page.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { savedModeName, toFranchiseActivity, type FranchiseClaimIn } from "@/domain/site/activityFeed";

const AT = "2026-12-09T15:00:00.000Z";
const ME = { name: "Ana", avatar: "a.png" };

const claim = (over: Partial<FranchiseClaimIn> = {}): FranchiseClaimIn => ({
  id: "lot-1",
  user_id: "u1",
  claimed_at: AT,
  month: "2026-12",
  tier: "star",
  price_paid: 14,
  player: { label: "2009 Kobe Bryant", rating: 94 },
  ...over,
});

// ── Happy path ────────────────────────────────────────────────────────────────

test("a signing shows the price as its result, and the player, his rating and tier, and the month", () => {
  const g = toFranchiseActivity(claim(), ME, "person");
  assert.deepEqual(g, {
    id: "franchise:lot-1",
    at: AT,
    userId: "u1",
    name: "Ana",
    avatar: "a.png",
    who: "person",
    mode: "franchise",
    pool: null,
    opponent: null,
    won: null,
    score: "$14",
    teamRating: null,
    oppRating: null,
    ratingChange: null,
    weekly: false,
    daily: false,
    detail: "signed 2009 Kobe Bryant (94, star) · 2026-12",
    href: "/franchise",
  });
  assert.equal(savedModeName(g.mode), "Franchise");
});

test("a free player signed at $0 shows $0, and an AI GM's signing is marked as theirs", () => {
  const g = toFranchiseActivity(claim({ price_paid: 0, tier: "bench" }), ME, "ai");
  assert.deepEqual([g.score, g.who, g.detail], ["$0", "ai", "signed 2009 Kobe Bryant (94, bench) · 2026-12"]);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("a player no pool has any more is shown by his tier alone", () => {
  const g = toFranchiseActivity(claim({ player: null, tier: "role" }), ME, "person");
  assert.equal(g.detail, "signed a role · 2026-12");
});

test("a GM with no profile is shown as Unknown GM", () => {
  const g = toFranchiseActivity(claim(), undefined, "person");
  assert.deepEqual([g.name, g.avatar], ["Unknown GM", null]);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("two signings by the same GM at the same moment keep separate ids (one per lot)", () => {
  const a = toFranchiseActivity(claim({ id: "lot-1" }), ME, "person");
  const b = toFranchiseActivity(claim({ id: "lot-2" }), ME, "person");
  assert.notEqual(a.id, b.id);
});
