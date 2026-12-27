/**
 * Action: building the locker's jerseys from the pools (jerseyCatalog, src/domain/players/jerseyCatalog.ts):
 * every team and number a player wore in a version rated JERSEY_MIN_RATING or more, his main jersey keyed
 * by his id, the rest "<id>-<team>-<number>".
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { FICTIONAL_ID, isTeam, JERSEY_MIN_RATING, jerseyCatalog, jerseyPlayers } from "@/domain/players/jerseyCatalog";
import type { Player, PoolEntry } from "@/domain/types";

const player = (id: number, name: string, number: number, teams: string[]) =>
  ({ id, name, number, teams, positions: ["SF"], era: "2010s", rating: 95 }) as unknown as Player;
const entry = (p: Player, team: string, number: number, rating: number, extra: Partial<PoolEntry> = {}) =>
  ({
    ...p,
    entryId: `${p.id}-${team}-${number}-${rating}`,
    playerId: p.id,
    team,
    number,
    rating,
    ...extra,
  }) as PoolEntry;

const KD = player(16, "Kevin Durant", 35, ["SuperSonics/Thunder", "Warriors", "Nets", "Suns"]);
const KOBE = player(12, "Kobe Bryant", 24, ["Lakers"]);
const MIN = JERSEY_MIN_RATING;

// ── Happy ────────────────────────────────────────────────────────────

test("each team and number with a version at the bar is a jersey: his main one (Thunder, listed as SuperSonics/Thunder) keyed by his id", () => {
  const c = jerseyCatalog(
    [entry(KD, "Thunder", 35, MIN + 4), entry(KD, "Warriors", 35, MIN + 5), entry(KD, "Nets", 7, MIN + 1)],
    [KD],
  );
  assert.deepEqual(
    c.map((v) => v.key),
    ["16", "16-warriors-35", "16-nets-7"],
  );
});

test("the main jersey is the team and number in players.json, keyed by the id, first", () => {
  const c = jerseyCatalog([entry(KOBE, "Lakers", 8, MIN + 3), entry(KOBE, "Lakers", 24, MIN + 7)], [KOBE]);
  assert.deepEqual(
    c.map((v) => [v.key, v.team, v.number]),
    [
      ["12", "Lakers", 24],
      ["12-lakers-8", "Lakers", 8],
    ],
  );
});

test("one jersey per team and number, however many versions wore it", () => {
  const c = jerseyCatalog([entry(KOBE, "Lakers", 24, MIN), entry(KOBE, "Lakers", 24, MIN + 7)], [KOBE]);
  assert.equal(c.length, 1);
});

test("the best players come first, by their best version", () => {
  const c = jerseyCatalog([entry(KD, "Warriors", 35, MIN + 5), entry(KOBE, "Lakers", 24, MIN + 7)], [KD, KOBE]);
  assert.deepEqual(
    c.map((v) => v.playerId),
    [12, 16],
  );
});

test("a hand-picked extra under the bar is a jersey (Nash's Mavericks #13), after the player's 90+ ones; another team under the bar isn't", () => {
  const NASH = player(34, "Steve Nash", 13, ["Suns", "Mavericks"]);
  const keys = jerseyCatalog(
    [entry(NASH, "Suns", 13, MIN + 4), entry(NASH, "Mavericks", 13, MIN - 1), entry(NASH, "Lakers", 10, MIN - 1)],
    [NASH],
  ).map((v) => v.key);
  assert.deepEqual(keys, ["34", "34-mavericks-13"]);
});

test("a player whose only jersey is an extra is in, ranked by that version (Maravich's Jazz #7 after a 90+ player)", () => {
  const PISTOL = player(93, "Pete Maravich", 44, ["Hawks", "Jazz", "Celtics"]);
  const keys = jerseyCatalog([entry(PISTOL, "Jazz", 7, MIN - 1), entry(KOBE, "Lakers", 24, MIN)], [PISTOL, KOBE]).map(
    (v) => v.key,
  );
  assert.deepEqual(keys, ["12", "93-jazz-7"]);
});

test("00 is its own number", () => {
  const P = player(5, "Robert Parish", 0, ["Celtics"]);
  const c = jerseyCatalog([entry(P, "Celtics", 0, MIN, { doubleZero: true })], [{ ...P, doubleZero: true } as Player]);
  assert.deepEqual(c, [{ key: "5", playerId: 5, team: "Celtics", number: 0, doubleZero: true, rating: MIN }]);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a team or number only worn in versions under the bar isn't a jersey", () => {
  const c = jerseyCatalog([entry(KD, "Thunder", 35, MIN), entry(KD, "Suns", 35, MIN - 1)], [KD]);
  assert.deepEqual(
    c.map((v) => v.team),
    ["Thunder"],
  );
});

test("a movie team's player (the Monstars, the Goon Squad) has no Legends jersey, however he's rated", () => {
  const monstar = player(FICTIONAL_ID + 1, "Pound", 1, ["Monstars"]);
  const entries = [entry(monstar, "Monstars", 1, 99, { teams: ["Monstars"] })];
  assert.deepEqual(jerseyCatalog(entries, [monstar]), []);
  // He's still a locker player, so his Legends achievement can name him.
  assert.deepEqual(
    jerseyPlayers(entries, []).map((p) => p.id),
    [FICTIONAL_ID + 1],
  );
});

// ── Invalid ──────────────────────────────────────────────────────────

test("an entry for a player who isn't in players.json is skipped", () => {
  assert.deepEqual(jerseyCatalog([entry(KD, "Thunder", 35, 99)], [KOBE]), []);
});

// ── isTeam: a players.json team against a pool's ─────────────────────

test("a team listed with its old name matches either name", () => {
  assert.deepEqual(
    [isTeam("SuperSonics/Thunder", "Thunder"), isTeam("SuperSonics/Thunder", "SuperSonics")],
    [true, true],
  );
});

test("another team doesn't match", () => {
  assert.equal(isTeam("Warriors", "Thunder"), false);
});

test("an empty team matches nothing", () => {
  assert.deepEqual([isTeam("", "Thunder"), isTeam("Warriors", "")], [false, false]);
});

// ── jerseyPlayers: the locker's players who are only in the pools ──────

const NOAH = player(4127, "Joakim Noah", 13, ["Bulls"]);

test("a player with a 90+ version who isn't in players.json is a locker player, as his best version", () => {
  const ps = jerseyPlayers(
    [entry(NOAH, "Bulls", 13, MIN + 2, { teams: ["Knicks", "Bulls"] }), entry(NOAH, "Knicks", 55, MIN - 5)],
    [KOBE],
  );
  assert.deepEqual(
    ps.map((p) => [p.id, p.name, p.number, p.rating, p.teams]),
    [[4127, "Joakim Noah", 13, MIN + 2, ["Bulls", "Knicks"]]],
  );
});

test("his jersey is in the locker, keyed by his id, once he's added beside players.json", () => {
  const entries = [entry(NOAH, "Bulls", 13, MIN + 2, { teams: ["Bulls"] })];
  const all = [KOBE, ...jerseyPlayers(entries, [KOBE])];
  assert.deepEqual(
    jerseyCatalog(entries, all).map((v) => v.key),
    ["4127"],
  );
});

test("a player already in players.json, or with no version at the bar, isn't added", () => {
  assert.deepEqual(jerseyPlayers([entry(KOBE, "Lakers", 24, MIN + 7)], [KOBE]), []);
  assert.deepEqual(jerseyPlayers([entry(NOAH, "Bulls", 13, MIN - 1, { teams: ["Bulls"] })], []), []);
});

test("among his versions at the same rating, the pools' order doesn't change which one he is", () => {
  const a = entry(NOAH, "Bulls", 13, MIN, { teams: ["Bulls"], entryId: "a" });
  const b = entry(NOAH, "Knicks", 55, MIN, { teams: ["Knicks"], entryId: "b" });
  assert.deepEqual(jerseyPlayers([a, b], []), jerseyPlayers([b, a], []));
  assert.equal(jerseyPlayers([b, a], [])[0].number, 13);
});

test("a jersey carries his best season in it: its group and price in the locker", () => {
  const c = jerseyCatalog(
    [entry(KOBE, "Lakers", 24, MIN), entry(KOBE, "Lakers", 24, 99), entry(KOBE, "Lakers", 8, 95)],
    [KOBE],
  );
  assert.deepEqual(
    c.map((v) => [v.number, v.rating]),
    [
      [24, 99],
      [8, 95],
    ],
  );
});
