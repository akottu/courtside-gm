import assert from "node:assert/strict";
import { test } from "node:test";
import { buildGameRecord } from "@/domain/gameRecord";
import { franchisePlayer, franchisePlayers, pickLotPlayer, tierOf, versionKey } from "@/domain/modes/franchise";
import { rebuildSavedGame } from "@/domain/modes/savedGame";
import { drawPairs } from "@/domain/modes/packageDeal";
import { familyPairs } from "@/domain/players/families";
import { decodePool, encodePools } from "@/domain/players/poolCodec";
import { drawPool, getPool, getPoolEntries } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";
import { eraLabel, jerseyNumber, type Player, type PoolEntry, type RosterEntry } from "@/domain/types";

const KOBE = 12;

test("Versions: a card shows his season, and a player without one shows his era", () => {
  assert.equal(eraLabel({ era: "2000s", season: 2009 }), "2009");
  assert.equal(eraLabel({ era: "1990s-2000s" }), "1990s-2000s");
});

test("Versions: the compact pool data keeps each entry's season, and a pool can hold two seasons of one player", () => {
  const base = {
    playerId: KOBE,
    name: "Kobe Bryant",
    positions: ["SG"],
    teams: ["Lakers"],
    country: "USA",
    draftYear: 1996,
    team: "Lakers",
  };
  const entries: PoolEntry[] = [
    {
      ...base,
      entryId: "kobe-bryant-lakers-2001-p",
      season: 2001,
      number: 8,
      era: "2000s",
      rating: 93,
      accolades: ["2x Champion"],
      rings: 2,
    },
    {
      ...base,
      entryId: "kobe-bryant-lakers-2009-p",
      season: 2009,
      number: 24,
      era: "2000s",
      rating: 97,
      accolades: ["MVP"],
      rings: 4,
    },
    // Same season again in another pool, and a player with no season at all.
    { ...base, entryId: "odd-id", season: 2009, number: 24, era: "2000s", rating: 96, accolades: ["MVP"], rings: 4 },
    {
      ...base,
      playerId: 90001,
      name: "Uncle Drew",
      entryId: "uncle-drew-lakers-p",
      number: 1,
      era: "2010s",
      rating: 44,
      accolades: [],
      rings: 0,
    },
  ];
  const files = { p: entries.slice(0, 2), q: entries.slice(2) };
  const data = encodePools(["p", "q"], files);
  assert.deepEqual(decodePool(data, "p"), files.p);
  assert.deepEqual(decodePool(data, "q"), files.q);
});

test("Versions: a draw never deals two versions of the same player", () => {
  // Lakers Legends has two Kobes and two LeBrons.
  const entries = getPoolEntries("lakers-legends");
  const kobes = entries.filter((e) => e.playerId === KOBE);
  assert.ok(new Set(kobes.map((e) => e.season)).size >= 2, "two Kobe seasons in the pool");
  for (let k = 0; k < 40; k++) {
    for (const players of [
      withSeed(`v-${k}`, () => getPool("lakers-legends")),
      withSeed(`d-${k}`, () => drawPool("lakers-legends")),
    ]) {
      const ids = players.map((p) => p.id);
      assert.equal(new Set(ids).size, ids.length);
    }
  }
});

test("Versions: Franchise lists every version once, and a version listed this month never comes back", () => {
  const all = franchisePlayers();
  const keys = all.map(versionKey);
  assert.equal(new Set(keys).size, keys.length, "each version once");
  const kobes = all.filter((p) => p.id === KOBE);
  assert.ok(kobes.length >= 2 && kobes.every((p) => p.season), "several Kobe seasons, each its own");

  // With every star version but one 2009 Kobe already listed, that Kobe is the only pick.
  const kobe09 = kobes.find((p) => p.season === 2009)!;
  const tier = tierOf(kobe09.rating);
  const listed = new Set(all.filter((p) => tierOf(p.rating) === tier && p !== kobe09).map(versionKey));
  for (let i = 0; i < 5; i++)
    assert.equal(
      pickLotPlayer(tier, listed, () => i / 5),
      kobe09,
    );
  listed.add(versionKey(kobe09));
  assert.equal(pickLotPlayer(tier, listed), null);
});

test("Versions: a board or roster line finds its season, and a line from before seasons finds the player", () => {
  const kobe01 = franchisePlayer(KOBE, 2001)!;
  assert.equal(kobe01.season, 2001);
  assert.equal(kobe01.number, 8);
  assert.equal(franchisePlayer(KOBE, 2009)!.season, 2009);
  const old = franchisePlayer(KOBE)!;
  assert.equal(old.id, KOBE);
  // A season no pool has falls back to the player too, never to nothing.
  assert.equal(franchisePlayer(KOBE, 1950)!.id, KOBE);
  assert.equal(franchisePlayer(123456), null);
});

test("Versions: a saved game keeps each player's season", () => {
  const players = getPool("lakers-legends").slice(0, 5);
  const roster = players.map((player): RosterEntry => ({ player, paid: 3, userBid: 3, cpuBid: 1 }));
  const record = buildGameRecord({
    userId: "u",
    category: "lakers-legends",
    userRoster: roster,
    cpuRoster: roster,
    history: [],
    series: { games: [], userWins: 4, cpuWins: 0, winner: "user" } as never,
    recapText: "",
    recapSource: "template",
  });
  const seasons = players.map((p: Player) => p.season);
  assert.ok(seasons.every(Boolean), "Lakers Legends players are season versions");
  assert.deepEqual(
    record.user_roster.map((s) => s.season),
    seasons,
  );
  const rebuilt = rebuildSavedGame({ ...record, id: "g", played_at: "2026-12-02T00:00:00Z", mode: "cpu" } as never);
  assert.deepEqual(
    rebuilt.draft.userRoster.map((e) => e!.player.season),
    seasons,
  );
});

test('Versions: "00" is its own number, and a saved game keeps it', () => {
  assert.equal(jerseyNumber({ number: 0, doubleZero: true }), "00");
  assert.equal(jerseyNumber({ number: 0 }), "0");
  const parish = getPool("celtics-legends").find((p) => p.name === "Robert Parish")!;
  assert.equal(jerseyNumber(parish), "00");
  const roster = [{ player: parish, paid: 3, userBid: 3, cpuBid: 1 }];
  const record = buildGameRecord({
    userId: "u",
    category: "celtics-legends",
    userRoster: roster,
    cpuRoster: roster,
    history: [],
    series: { games: [], userWins: 4, cpuWins: 0, winner: "user" } as never,
    recapText: "",
    recapSource: "template",
  });
  const rebuilt = rebuildSavedGame({ ...record, id: "g", played_at: "2026-12-02T00:00:00Z", mode: "cpu" } as never);
  assert.equal(jerseyNumber(rebuilt.draft.userRoster[0]!.player), "00");
  // The #0 pool is #0, not 00.
  assert.ok(getPoolEntries("jersey-0").every((e) => !e.doubleZero));
});

test("Versions: a film pool holds its NBA players; the characters they played are in their own pools", () => {
  const drew = getPoolEntries("uncle-drew");
  assert.equal(drew.find((e) => e.name === "Kyrie Irving")!.season, 2018, "Kyrie as he was the year the film came out");
  assert.ok(
    drew.every((e) => e.playerId < 90000),
    "only real players",
  );
  const characters = getPoolEntries("fictional-legends");
  assert.ok(characters.some((e) => e.name === "Uncle Drew") && characters.every((e) => e.playerId >= 90000));
  // A Monstar has the talent he stole: Pound plays as 1996 Charles Barkley.
  const pound = getPoolEntries("space-jam-2").find((e) => e.name === "Pound")!;
  const barkley = getPoolEntries("space-jam").find((e) => e.name === "Charles Barkley")!;
  assert.deepEqual([pound.rating, pound.number, pound.positions], [barkley.rating, barkley.number, barkley.positions]);
});

test("Versions: a player's country is where he was born, unless he plays for another", () => {
  const country = (pool: string, name: string) => getPoolEntries(pool).find((e) => e.name === name)?.country;
  assert.equal(country("international", "Joel Embiid"), "Cameroon");
  assert.equal(country("international", "Tony Parker"), "France", "born in Belgium, plays for France");
  assert.equal(country("2k-covers", "Kyrie Irving"), "USA", "born in Australia, plays for the US");
  assert.ok(getPoolEntries("international").every((e) => e.country && e.country !== "USA"));
});

test("Families: a family pool is drafted in real family pairs, each person once", () => {
  for (const pool of ["nba-brothers", "nba-dads-and-sons"]) {
    const family = new Set(familyPairs(pool).map(([a, b]) => `${a}-${b}`));
    for (let k = 0; k < 20; k++) {
      const pairs = withSeed(`fam-${pool}-${k}`, () => drawPairs(pool));
      assert.equal(pairs.length, 6);
      const ids = pairs.flatMap((p) => p.players.map((x) => x.id));
      assert.equal(new Set(ids).size, ids.length, "no one twice");
      for (const {
        players: [a, b],
      } of pairs)
        assert.ok(family.has(`${a.id}-${b.id}`), `${a.name} and ${b.name} are family`);
    }
  }
  // Steph and Dell are a pair, and so are Dell and Seth; Steph and LeBron are not.
  const id = (name: string) => getPoolEntries("nba-dads-and-sons").find((e) => e.name === name)!.playerId;
  const pairs = new Set(familyPairs("nba-dads-and-sons").map((p) => p.join("-")));
  assert.ok(pairs.has(`${id("Dell Curry")}-${id("Stephen Curry")}`));
  assert.ok(pairs.has(`${id("Dell Curry")}-${id("Seth Curry")}`));
  assert.ok(
    !pairs.has(`${id("Stephen Curry")}-${id("LeBron James")}`) &&
      !pairs.has(`${id("LeBron James")}-${id("Stephen Curry")}`),
  );
});
