/** chemistryBonuses: each roster slot's chemistry bonus (same first team; same country in International). */
import assert from "node:assert/strict";
import { test } from "node:test";
import { chemistryBonuses } from "@/domain/draft/chemistry";
import { getPool } from "@/domain/players/pools";
import type { Player } from "@/domain/types";
import { NO_CHEM, entry, madeUpPlayer, namedRoster, realPlayer, rosterOf } from "../../helpers/draft";

// ── Happy ────────────────────────────────────────────────────────────

test("two players from the same franchise each get +2 and the rest get nothing", () => {
  const roster = namedRoster("Magic Johnson", "Kobe Bryant", "Kevin Durant", "Kevin Garnett", "Hakeem Olajuwon");
  assert.deepEqual(chemistryBonuses(roster), [2, 2, 0, 0, 0]);
});

test("a group of N teammates gives each of them +N, for groups of 2 to 5", () => {
  const lakers = ["Magic Johnson", "Kobe Bryant", "Elgin Baylor", "Anthony Davis", "Kareem Abdul-Jabbar"];
  for (let n = 2; n <= 5; n++) {
    const names = lakers.map((l, i) => (i < n ? l : NO_CHEM[i]));
    assert.deepEqual(
      chemistryBonuses(namedRoster(...names)),
      names.map((_, i) => (i < n ? n : 0)),
      `${n} Lakers`,
    );
  }
});

test("two separate pairs each earn their own +2", () => {
  const roster = namedRoster("Magic Johnson", "Kobe Bryant", "Scottie Pippen", "Dennis Rodman", "Hakeem Olajuwon");
  assert.deepEqual(chemistryBonuses(roster), [2, 2, 2, 2, 0]);
});

test("a Franchise head coach counts as one more teammate: two Lakers and a Lakers coach get +3 each", () => {
  const roster = namedRoster("Magic Johnson", "Kobe Bryant", "Kevin Durant", "Kevin Garnett", "Hakeem Olajuwon");
  assert.deepEqual(chemistryBonuses(roster, undefined, "Lakers"), [3, 3, 0, 0, 0]);
});

test("one player and a coach from his team make a pair: +2", () => {
  const roster = namedRoster("Magic Johnson", "Kevin Durant", "Kevin Garnett", "Hakeem Olajuwon", "Scottie Pippen");
  assert.deepEqual(chemistryBonuses(roster, undefined, "Lakers"), [2, 0, 0, 0, 0]);
});

test("same-country players get +2 each in the International pool", () => {
  // Parker (Spurs) and Gobert (Jazz) are both French; the others are from three other countries.
  const roster = namedRoster("Tony Parker", "Steve Nash", "Giannis Antetokounmpo", "Dirk Nowitzki", "Rudy Gobert");
  assert.deepEqual(chemistryBonuses(roster, "international"), [2, 0, 0, 0, 2]);
});

test("countrymen drawn from the International pool's own data get chemistry there", () => {
  const pool = getPool("international");
  const [a, b] = countrymen(pool);
  assert.deepEqual(chemistryBonuses(rosterOf([a, b, null, null, null]), "international"), [2, 2, 0, 0, 0]);
});

test("team and country chemistry don't stack: each player gets the bigger of the two", () => {
  // Spurs trio (Parker, Ginobili, Duncan) plus Gobert: Parker is in the trio (+3) and the
  // French pair with Gobert (+2), so he keeps +3; Gobert has only the pair (+2).
  const roster = namedRoster("Tony Parker", "Manu Ginobili", "Giannis Antetokounmpo", "Tim Duncan", "Rudy Gobert");
  assert.deepEqual(chemistryBonuses(roster, "international"), [3, 3, 0, 3, 2]);
});

test("a pair who are both teammates and countrymen get +2, not +4", () => {
  // Parker and Wembanyama: Spurs and French.
  const roster = namedRoster(
    "Tony Parker",
    "Steve Nash",
    "Giannis Antetokounmpo",
    "Dirk Nowitzki",
    "Victor Wembanyama",
  );
  assert.deepEqual(chemistryBonuses(roster, "international"), [2, 0, 0, 0, 2]);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a coach from a team none of the players came from changes nothing", () => {
  const roster = namedRoster("Magic Johnson", "Kobe Bryant", "Kevin Durant", "Kevin Garnett", "Hakeem Olajuwon");
  assert.deepEqual(chemistryBonuses(roster, undefined, "Knicks"), chemistryBonuses(roster));
});

test("players from five different franchises have no chemistry", () => {
  assert.deepEqual(chemistryBonuses(namedRoster(...NO_CHEM)), [0, 0, 0, 0, 0]);
});

test("chemistry goes by each player's first team, so a later stop with the same team doesn't count", () => {
  // Karl Malone and LeBron James both played for the Lakers, but neither is listed first as a Laker.
  assert.ok(realPlayer("Karl Malone").teams.includes("Lakers"));
  assert.ok(realPlayer("LeBron James").teams.includes("Lakers"));
  const roster = namedRoster("Magic Johnson", "Stephen Curry", "LeBron James", "Karl Malone", "Hakeem Olajuwon");
  assert.deepEqual(chemistryBonuses(roster), [0, 0, 0, 0, 0]);
});

test("countrymen get no country chemistry outside the International pool", () => {
  const roster = namedRoster("Tony Parker", "Steve Nash", "Giannis Antetokounmpo", "Dirk Nowitzki", "Rudy Gobert");
  assert.deepEqual(chemistryBonuses(roster, "hall-of-fame"), [0, 0, 0, 0, 0]);
  assert.deepEqual(chemistryBonuses(roster), [0, 0, 0, 0, 0]);
});

test("one player from a country is not a country group", () => {
  const roster = namedRoster("Tony Parker", "Steve Nash", "Giannis Antetokounmpo", "Dirk Nowitzki", "Hakeem Olajuwon");
  assert.deepEqual(chemistryBonuses(roster, "international"), [0, 0, 0, 0, 0]);
});

test("a single-franchise pool (Lakers Legends) turns chemistry off for a full Lakers five", () => {
  const roster = namedRoster("Magic Johnson", "Kobe Bryant", "Elgin Baylor", "Anthony Davis", "Kareem Abdul-Jabbar");
  assert.deepEqual(chemistryBonuses(roster, "lakers-legends"), [0, 0, 0, 0, 0]);
  assert.deepEqual(chemistryBonuses(roster, "hall-of-fame"), [5, 5, 5, 5, 5], "a mixed pool keeps it");
});

// ── Invalid input ────────────────────────────────────────────────────

test("a coach's team doesn't turn chemistry back on in a single-franchise pool", () => {
  const roster = namedRoster("Magic Johnson", "Kobe Bryant", "Elgin Baylor", "Anthony Davis", "Kareem Abdul-Jabbar");
  assert.deepEqual(chemistryBonuses(roster, "lakers-legends", "Lakers"), [0, 0, 0, 0, 0]);
});

test("empty slots never get a bonus, and an all-empty roster gets none at all", () => {
  assert.deepEqual(
    chemistryBonuses(namedRoster("Magic Johnson", null, null, null, "Kareem Abdul-Jabbar")),
    [2, 0, 0, 0, 2],
  );
  assert.deepEqual(chemistryBonuses([null, null, null, null, null]), [0, 0, 0, 0, 0]);
});

test("an unknown pool id keeps team chemistry (it isn't treated as single-franchise)", () => {
  const roster = namedRoster("Magic Johnson", "Kobe Bryant", "Elgin Baylor", "Anthony Davis", "Kareem Abdul-Jabbar");
  assert.deepEqual(chemistryBonuses(roster, "no-such-pool"), [5, 5, 5, 5, 5]);
});

test("players with no country listed don't form a country group in the International pool", () => {
  const roster = rosterOf([madeUpPlayer(80, ["PG"]), madeUpPlayer(80, ["SG"]), null, null, null]);
  assert.deepEqual(chemistryBonuses(roster, "international"), [0, 0, 0, 0, 0]);
});

test("players with no first team don't form a team group", () => {
  const teamless = (pos: string): Player => ({ ...madeUpPlayer(80, [pos]), teams: [] });
  const roster = [entry(teamless("PG")), entry(teamless("SG")), null, null, null];
  assert.deepEqual(chemistryBonuses(roster), [0, 0, 0, 0, 0]);
});

/** Two players from the same country who never shared a first team. */
function countrymen(pool: Player[]): [Player, Player] {
  for (const a of pool) {
    const b = pool.find((p) => p !== a && p.country === a.country && p.teams[0] !== a.teams[0]);
    if (a.country && b) return [a, b];
  }
  throw new Error("no countrymen in the pool");
}
