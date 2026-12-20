// Who actually played together (src/domain/players/tenure): each player's stints, from his season versions in
// every pool, and two players are teammates when their stints on one team overlap.
import assert from "node:assert/strict";
import { test } from "node:test";
import { hasSeasons, stintsFrom, stintsOf, teammatesOn } from "@/domain/players/tenure";

const S = (playerId: number, season: number, team: string) => ({ playerId, season, team });

// ── Happy ───────────────────────────────────────────────────────────

test("a player's seasons make stints: runs on one team, ended by a season on another", () => {
  const stints = stintsFrom([
    S(1, 2016, "Cavaliers"),
    S(1, 2004, "Cavaliers"),
    S(1, 2012, "Heat"),
    S(1, 2010, "Cavaliers"),
    S(1, 2018, "Cavaliers"),
  ]);
  assert.deepEqual(stintsOf(1, stints), [
    { team: "Cavaliers", from: 2004, to: 2010 },
    { team: "Heat", from: 2012, to: 2012 },
    { team: "Cavaliers", from: 2016, to: 2018 },
  ]);
});

test("two players whose versions are from different seasons are teammates when their stints overlap", () => {
  // Klay only as 2014 and 2016, Steph only as 2015 and 2017: no shared season, but both stints cover 2015-16.
  const stints = stintsFrom([
    S(63, 2014, "Warriors"),
    S(63, 2016, "Warriors"),
    S(17, 2015, "Warriors"),
    S(17, 2017, "Warriors"),
  ]);
  assert.deepEqual(teammatesOn(63, 17, stints), { team: "Warriors", from: 2015, to: 2016 });
});

test("from the real pools: Klay and Steph, Jordan and Rodman, Kobe and Shaq played together", () => {
  assert.equal(teammatesOn(63, 17)?.team, "Warriors");
  assert.deepEqual(teammatesOn(1, 183), { team: "Bulls", from: 1996, to: 1997 });
  assert.equal(teammatesOn(12, 11)?.team, "Lakers");
});

// ── Sad ─────────────────────────────────────────────────────────────

test("the same franchise in different years isn't teammates: Magic and Kobe, Magic and Rodman", () => {
  assert.equal(teammatesOn(6, 12), null);
  assert.equal(teammatesOn(6, 183), null);
});

test("stints on the same team that don't overlap aren't teammates", () => {
  const stints = stintsFrom([S(1, 1990, "Lakers"), S(1, 1995, "Lakers"), S(2, 1996, "Lakers")]);
  assert.equal(teammatesOn(1, 2, stints), null);
});

// ── Invalid ─────────────────────────────────────────────────────────

test("a player with no seasons has no stints and no teammates; nobody is his own teammate", () => {
  const stints = stintsFrom([S(1, 2000, "Bulls")]);
  assert.deepEqual(stintsOf(99, stints), []);
  assert.equal(hasSeasons(99, stints), false);
  assert.equal(teammatesOn(1, 99, stints), null);
  assert.equal(teammatesOn(1, 1, stints), null);
  assert.deepEqual(stintsFrom([]).size, 0);
});
