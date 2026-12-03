// The cards Higher or Lower draws from (seasonVersions, versionKey;
// src/domain/modes/higherLower.ts): every season version of every player in at
// least HL_MIN_POOLS pools, each with that season's team, position and rating.
// Invalid input: n/a, it takes none.
import assert from "node:assert/strict";
import { test } from "node:test";
import { HL_MIN_POOLS, seasonVersions, versionKey } from "@/domain/modes/higherLower";
import { allPoolIds, getPoolEntries } from "@/domain/players/pools";

const VERSIONS = seasonVersions();
const poolCount = new Map<number, number>();
for (const id of allPoolIds())
  for (const playerId of Array.from(new Set(getPoolEntries(id).map((e) => e.playerId))))
    poolCount.set(playerId, (poolCount.get(playerId) ?? 0) + 1);

// ── Happy ────────────────────────────────────────────────────────────

test("one player's seasons are separate cards, each with that season's team and rating", () => {
  const lebron = VERSIONS.filter((p) => p.name === "LeBron James");
  assert.ok(lebron.length > 3, "several LeBron seasons");
  assert.equal(new Set(lebron.map((p) => p.season)).size, lebron.length, "one card a season");
  assert.ok(new Set(lebron.map((p) => p.teams[0])).size > 1, "Cavaliers, Heat, Lakers…");
  assert.ok(new Set(lebron.map((p) => p.rating)).size > 1, "ratings differ by season");
});

test("each card's season, team, position and rating are its pool entry's", () => {
  const card = VERSIONS.find((p) => p.name === "LeBron James" && p.season === 2013)!;
  const entry = allPoolIds()
    .flatMap(getPoolEntries)
    .find((e) => e.playerId === card.id && e.season === 2013)!;
  assert.equal(card.rating, entry.rating);
  assert.equal(card.teams[0], entry.team);
});

test("the list is the same whatever order it's built in, and no card twice", () => {
  assert.deepEqual(seasonVersions().map(versionKey), VERSIONS.map(versionKey));
  assert.equal(new Set(VERSIONS.map(versionKey)).size, VERSIONS.length);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("deep cuts in fewer than the minimum pools, and anyone without a real season, are left out", () => {
  assert.ok(
    VERSIONS.every((p) => p.season),
    "no celebrities, movie characters or never-played picks",
  );
  assert.ok(VERSIONS.every((p) => (poolCount.get(p.id) ?? 0) >= HL_MIN_POOLS));
  const deepCut = Array.from(poolCount.entries()).find(([, n]) => n < HL_MIN_POOLS)![0];
  assert.ok(!VERSIONS.some((p) => p.id === deepCut));
});
