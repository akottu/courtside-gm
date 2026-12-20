/** modeStrength: a roster's team strength as its mode's own sim sees it. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { blacktopTeamStrength } from "@/domain/modes/blacktop";
import { gmTeamStrength } from "@/domain/modes/fullGm";
import { createMatchDraft, GAME_MODES, modeStrength } from "@/domain/modes/modes";
import { expandPackageRoster } from "@/domain/modes/packageDeal";
import { withSeed } from "@/domain/rng";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { oneManStrength } from "@/domain/modes/oneManShow";
import { teamStrength } from "@/domain/simulation/simulation";
import { DEFAULT_POOL } from "@/domain/types";
import { blacktopTeam, entry, gmTeam, madeUpPlayer, namedRoster, rosterOf } from "../../helpers/draft";
import { lockerRoomBonuses, ownBonus } from "@/domain/modes/lockerRoom";

// Two teammates: their chemistry counts in a mixed pool and is off in a single-franchise one,
// so these tests also check the pool is passed through.
const MIXED = "hall-of-fame";
const SINGLE_FRANCHISE = "lakers-legends";

test("Blacktop's strength is its own sim's strength for the game's pool", () => {
  const team = blacktopTeam(85);
  team[0] = entry(madeUpPlayer(85, ["PG"], "Same"));
  team[1] = entry(madeUpPlayer(85, ["SF"], "Same"));
  for (const pool of [MIXED, SINGLE_FRANCHISE]) {
    assert.equal(modeStrength("blacktop", team, pool), blacktopTeamStrength(team, pool), pool);
  }
  assert.ok(modeStrength("blacktop", team, MIXED) > modeStrength("blacktop", team, SINGLE_FRANCHISE));
});

test("Full GM's strength is its own sim's strength for the game's pool", () => {
  const team = gmTeam(85);
  team[0] = entry(madeUpPlayer(85, ["PG"], "Same"));
  team[1] = entry(madeUpPlayer(85, ["SG"], "Same"));
  for (const pool of [MIXED, SINGLE_FRANCHISE]) {
    assert.equal(modeStrength("full-gm", team, pool), gmTeamStrength(team, pool), pool);
  }
  assert.ok(modeStrength("full-gm", team, MIXED) > modeStrength("full-gm", team, SINGLE_FRANCHISE));
});

test("every five-man mode adds chemistry to the standard strength (One-Man Show and Locker Room to their own)", () => {
  const team = namedRoster("Magic Johnson", "Kobe Bryant", "Kevin Durant", "Kevin Garnett", "Hakeem Olajuwon");
  const expected = teamStrength(team) + chemistryBoost(team, "hall-of-fame");
  assert.equal(
    modeStrength("one-man-show", team, "hall-of-fame"),
    oneManStrength(team) + chemistryBoost(team, "hall-of-fame"),
  );
  // Locker Room adds its bonuses (this five: rings, a Finals MVP and more).
  assert.equal(
    modeStrength("locker-room", team, "hall-of-fame"),
    expected + ownBonus(lockerRoomBonuses(team, "hall-of-fame")),
  );
  assert.ok(ownBonus(lockerRoomBonuses(team, "hall-of-fame")) > 0);
  for (const m of GAME_MODES.filter(
    (g) => g.rules === "standard" && g.id !== "one-man-show" && g.id !== "locker-room",
  )) {
    assert.equal(modeStrength(m.id, team, "hall-of-fame"), expected, m.id);
  }
  assert.ok(chemistryBoost(team, "hall-of-fame") > 0, "the team has chemistry to add");
});

test("Luxury Tax takes the tax off: a five that cost $40 plays 3.6 under the same five at $25", () => {
  const players = namedRoster("Magic Johnson", "Kobe Bryant", "Kevin Durant", "Kevin Garnett", "Hakeem Olajuwon").map(
    (e) => e!.player,
  );
  const cheap = rosterOf(players, 5);
  const dear = rosterOf(players, 8);
  const gap = modeStrength("luxury-tax", cheap, MIXED) - modeStrength("luxury-tax", dear, MIXED);
  assert.equal(Math.round(gap * 10) / 10, 3.6);
});

test("Package Deal's strength is the best five from its three pairs (the weakest fit cut), chemistry in", () => {
  // This seed's best five has chemistry, so leaving it out would show.
  const d = withSeed("h2h-pkg-2", () => createMatchDraft("package-deal", DEFAULT_POOL));
  const roster = rosterOf(d.pool.slice(0, 3), 5);
  const five = expandPackageRoster(d, roster).roster;
  assert.equal(five.filter(Boolean).length, 5, "starting state: six players, one cut");
  assert.ok(chemistryBoost(five, DEFAULT_POOL) > 0, "starting state: the five have chemistry");
  assert.equal(
    modeStrength("package-deal", roster, DEFAULT_POOL, 0, d.packages),
    teamStrength(five) + chemistryBoost(five, DEFAULT_POOL),
  );
  assert.notEqual(
    modeStrength("package-deal", roster, DEFAULT_POOL, 0, d.packages),
    modeStrength("standard", roster, DEFAULT_POOL),
    "not the pairs' stand-ins as three players",
  );
});

test("a player out of position lowers a five-man team's strength", () => {
  const inPlace = rosterOf(["PG", "SG", "SF", "PF", "C"].map((p) => madeUpPlayer(80, [p])));
  const flipped = [...inPlace].reverse();
  assert.ok(modeStrength("standard", flipped, DEFAULT_POOL) < modeStrength("standard", inPlace, DEFAULT_POOL));
});

test("an empty roster has no strength in any mode", () => {
  assert.equal(modeStrength("standard", Array(5).fill(null), DEFAULT_POOL), 0);
  assert.equal(modeStrength("blacktop", Array(3).fill(null), DEFAULT_POOL), 0);
  assert.equal(modeStrength("full-gm", Array(13).fill(null), DEFAULT_POOL), 0);
});
