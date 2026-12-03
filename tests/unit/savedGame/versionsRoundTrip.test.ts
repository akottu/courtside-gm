// A saved game keeps each player's season version and "00" (buildGameRecord
// writing the row, rebuildSavedGame reading it back; src/domain/gameRecord.ts,
// src/domain/modes/savedGame.ts), through the jsonb round trip.
// Sad path: a game saved before seasons is in tests/unit/savedGame/rebuild.
// Invalid input: n/a, the rosters come from the engine.
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildGameRecord } from "@/domain/gameRecord";
import { rebuildSavedGame } from "@/domain/modes/savedGame";
import { getPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";
import type { SeriesResult } from "@/domain/simulation/simulation";
import { jerseyNumber, type Player, type RosterEntry } from "@/domain/types";
import { asRecord, viaDb } from "../../helpers/savedGame";

const SERIES: SeriesResult = { games: [], userWins: 4, cpuWins: 0, winner: "user" };
/** The row a won game with these five on each side saves, back from the database and rebuilt. */
function saveAndReopen(category: string, players: Player[]) {
  const roster = players.map((player): RosterEntry => ({ player, paid: 3, userBid: 3, cpuBid: 1 }));
  const record = buildGameRecord({
    userId: "u",
    category,
    userRoster: roster,
    cpuRoster: roster,
    history: [],
    series: SERIES,
    recapText: "",
    recapSource: "template",
  });
  return { record, rebuilt: rebuildSavedGame(viaDb(asRecord({ ...record }, "cpu"))) };
}

// ── Happy ────────────────────────────────────────────────────────────

test("each player's season is saved and comes back on reopening", () => {
  const players = withSeed("vrt", () => getPool("lakers-legends")).slice(0, 5);
  const seasons = players.map((p) => p.season);
  assert.ok(seasons.every(Boolean), "fixture: Lakers Legends players are season versions");
  const { record, rebuilt } = saveAndReopen("lakers-legends", players);
  assert.deepEqual(
    record.user_roster.map((s) => s.season),
    seasons,
  );
  assert.deepEqual(
    rebuilt.draft.userRoster.map((e) => e!.player.season),
    seasons,
  );
});

test("a season version's positions that season come back with it", () => {
  const players = withSeed("vrt-pos", () => getPool("lakers-legends")).slice(0, 5);
  const { rebuilt } = saveAndReopen("lakers-legends", players);
  for (const p of players) {
    const back = rebuilt.draft.userRoster.find((e) => e?.player.id === p.id);
    assert.deepEqual(back?.player.positions, p.positions, p.name);
  }
});

test("Robert Parish's 00 is saved and still 00 on reopening", () => {
  const parish = getPool("celtics-legends").find((p) => p.name === "Robert Parish");
  assert.ok(parish, "fixture: Parish is a Celtics legend");
  const { rebuilt } = saveAndReopen("celtics-legends", [parish]);
  assert.equal(jerseyNumber(rebuilt.draft.userRoster.find(Boolean)!.player), "00");
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a plain #0 is not saved as 00", () => {
  const zero = getPool("jersey-0").find((p) => p.number === 0);
  assert.ok(zero, "fixture: the #0 pool has a #0");
  const { record, rebuilt } = saveAndReopen("jersey-0", [zero]);
  assert.equal(record.user_roster[0].double_zero, undefined);
  assert.equal(jerseyNumber(rebuilt.draft.userRoster.find(Boolean)!.player), "0");
});
