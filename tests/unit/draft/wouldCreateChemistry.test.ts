/** wouldCreateChemistry: whether a player up for bid has teammates (or International countrymen) on a roster. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { wouldCreateChemistry } from "@/domain/draft/chemistry";
import { getPool } from "@/domain/players/pools";
import { madeUpPlayer, namedRoster, realPlayer, rosterOf } from "../../helpers/draft";

test("a player whose first team has two players on the roster counts both", () => {
  const roster = namedRoster("Magic Johnson", null, null, null, "Kareem Abdul-Jabbar");
  assert.deepEqual(wouldCreateChemistry(realPlayer("Kobe Bryant"), roster), { hasTeammate: true, teammateCount: 2 });
});

test("in the International pool a countryman counts, taking the bigger of team and country", () => {
  const roster = namedRoster("Tony Parker", null, "Victor Wembanyama", null, null);
  // Gobert: French like both, teammate of neither.
  assert.deepEqual(wouldCreateChemistry(realPlayer("Rudy Gobert"), roster, "international"), {
    hasTeammate: true,
    teammateCount: 2,
  });
  // Ginobili: Spurs teammate of both (2), Argentine with neither.
  assert.deepEqual(wouldCreateChemistry(realPlayer("Manu Ginobili"), roster, "international"), {
    hasTeammate: true,
    teammateCount: 2,
  });
});

test("a player who is both teammate and countryman of the same player counts him once", () => {
  // Wembanyama and Parker: both Spurs, both French.
  const roster = namedRoster("Tony Parker", null, null, null, null);
  assert.deepEqual(wouldCreateChemistry(realPlayer("Victor Wembanyama"), roster, "international"), {
    hasTeammate: true,
    teammateCount: 1,
  });
});

test("the CPU sees a countryman from the International pool's own data", () => {
  const pool = getPool("international");
  const a = pool.find((p) => p.country === "France")!;
  const b = pool.find((p) => p.country === "France" && p.teams[0] !== a.teams[0])!;
  assert.deepEqual(wouldCreateChemistry(b, rosterOf([a, null, null, null, null]), "international"), {
    hasTeammate: true,
    teammateCount: 1,
  });
});

test("a player with no teammates on the roster creates no chemistry", () => {
  const roster = namedRoster("Magic Johnson", null, null, null, "Kareem Abdul-Jabbar");
  assert.deepEqual(wouldCreateChemistry(realPlayer("Stephen Curry"), roster), { hasTeammate: false, teammateCount: 0 });
});

test("a rostered player who only later played for the candidate's first team is not his teammate", () => {
  // LeBron James played for the Lakers, but his first (iconic) team is the Cavaliers.
  assert.ok(realPlayer("LeBron James").teams.includes("Lakers"));
  const roster = namedRoster(null, null, "LeBron James", null, null);
  assert.deepEqual(wouldCreateChemistry(realPlayer("Kobe Bryant"), roster), { hasTeammate: false, teammateCount: 0 });
});

test("a countryman outside the International pool creates no chemistry", () => {
  const roster = namedRoster("Tony Parker", null, "Victor Wembanyama", null, null);
  assert.deepEqual(wouldCreateChemistry(realPlayer("Rudy Gobert"), roster, "hall-of-fame"), {
    hasTeammate: false,
    teammateCount: 0,
  });
});

test("an all-empty roster gives no teammates", () => {
  assert.deepEqual(wouldCreateChemistry(realPlayer("Stephen Curry"), [null, null, null, null, null]), {
    hasTeammate: false,
    teammateCount: 0,
  });
});

test("a player with no team and no country matches nobody, even teamless players on the roster", () => {
  const blank = { teams: [] as string[] };
  const roster = rosterOf([{ ...madeUpPlayer(80, ["PG"]), teams: [] }, null, null]);
  assert.deepEqual(wouldCreateChemistry(blank, roster, "international"), { hasTeammate: false, teammateCount: 0 });
});
