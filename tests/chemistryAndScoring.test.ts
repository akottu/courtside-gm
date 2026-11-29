import { test } from "node:test";
import assert from "node:assert/strict";
import playersData from "@/content/players.json";
import {
  chemistryBonuses,
  chemistryBoost,
  countryCode,
  teamAbbrev,
  teammatePairs,
  wouldCreateChemistry,
} from "@/domain/draft/chemistry";
import { getDraftRules } from "@/domain/draft/draftRules";
import type { DraftState } from "@/domain/draft/draft";
import { GM_POSITIONS, GM_ROSTER_SIZE } from "@/domain/modes/fullGm";
import { BLACKTOP_POSITIONS } from "@/domain/modes/blacktop";
import type { PlayerTrait } from "@/domain/modes/xfactor";
import { xfactorSeries } from "@/domain/modes/xfactorSeries";
import { withSeed } from "@/domain/rng";
import { apportion, seriesBoxScores, topScorer, type BoxTeam, type GameBox } from "@/domain/simulation/boxScore";
import { draftBoxScores } from "@/domain/simulation/draftBoxScores";
import { SERIES_GAMES, WINS_TO_TAKE_SERIES, simulateSeries } from "@/domain/simulation/simulation";
import { penaltyForSlot } from "@/domain/draft/positionPenalty";
import { ROSTER_POSITIONS, type Player, type Roster, type RosterEntry } from "@/domain/types";

// ── Fixtures ─────────────────────────────────────────────────────────

const P = playersData as (Player & { country?: string })[];

function player(name: string): Player & { country?: string } {
  const p = P.find((x) => x.name === name);
  assert.ok(p, `fixture player missing: ${name}`);
  return p;
}

function entry(p: Player, paid = 5): RosterEntry {
  return { player: p, paid, userBid: paid, cpuBid: 0 };
}

/** A roster from names in slot order; null leaves the slot empty. */
function roster(...names: (string | null)[]): Roster {
  return names.map((n) => (n ? entry(player(n)) : null));
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

// Five players from five different franchises, each in a natural slot.
const NO_CHEM = ["Stephen Curry", "Dwyane Wade", "Kevin Durant", "Kevin Garnett", "Hakeem Olajuwon"];
// A comparable five, also five different franchises, no overlap with NO_CHEM.
const OPPONENT = ["Isiah Thomas", "Devin Booker", "Dominique Wilkins", "Karl Malone", "Joel Embiid"];

// ── Chemistry ────────────────────────────────────────────────────────

test("players from five different franchises have no chemistry", () => {
  const r = roster(...NO_CHEM);
  assert.deepEqual(chemistryBonuses(r), [0, 0, 0, 0, 0]);
  assert.equal(chemistryBoost(r), 0);
});

test("two players from the same franchise each get +2; the rest get nothing", () => {
  const r = roster("Magic Johnson", "Kobe Bryant", "Kevin Durant", "Kevin Garnett", "Hakeem Olajuwon");
  assert.deepEqual(chemistryBonuses(r), [2, 2, 0, 0, 0]);
  assert.equal(chemistryBoost(r), 4 / 5);
});

test("chemistry goes by each player's first (iconic) team, so a later stop with the same team doesn't count", () => {
  // Karl Malone and LeBron James both played for the Lakers, but neither is listed first as a Laker.
  assert.ok(player("Karl Malone").teams.includes("Lakers"));
  assert.ok(player("LeBron James").teams.includes("Lakers"));
  const r = roster("Magic Johnson", "Stephen Curry", "LeBron James", "Karl Malone", "Hakeem Olajuwon");
  assert.deepEqual(chemistryBonuses(r), [0, 0, 0, 0, 0]);
});

test("a group of N teammates gives each of them +N, so a five-man team gains 0.8, 1.8, 3.2, 5.0 for 2–5", () => {
  const lakers = ["Magic Johnson", "Kobe Bryant", "Elgin Baylor", "Anthony Davis", "Kareem Abdul-Jabbar"];
  const expected = [0.8, 1.8, 3.2, 5.0];
  for (let n = 2; n <= 5; n++) {
    const names = lakers.map((l, i) => (i < n ? l : NO_CHEM[i]));
    const bonuses = chemistryBonuses(roster(...names));
    assert.deepEqual(
      bonuses,
      names.map((_, i) => (i < n ? n : 0)),
      `${n} Lakers`,
    );
    assert.ok(Math.abs(chemistryBoost(roster(...names)) - expected[n - 2]) < 1e-9, `${n} Lakers boost`);
  }
});

test("two separate pairs each earn their own +2", () => {
  const r = roster("Magic Johnson", "Kobe Bryant", "Scottie Pippen", "Dennis Rodman", "Hakeem Olajuwon");
  assert.deepEqual(chemistryBonuses(r), [2, 2, 2, 2, 0]);
  assert.equal(chemistryBoost(r), 8 / 5);
});

test("empty slots never get a bonus and count as zero in the team's average", () => {
  const r = roster("Magic Johnson", null, null, null, "Kareem Abdul-Jabbar");
  assert.deepEqual(chemistryBonuses(r), [2, 0, 0, 0, 2]);
  assert.equal(chemistryBoost(r), 4 / 5);
  assert.deepEqual(chemistryBonuses([null, null, null, null, null]), [0, 0, 0, 0, 0]);
  assert.equal(chemistryBoost([null, null, null, null, null]), 0);
});

test("same-country players get chemistry in the International pool only", () => {
  // Parker (Spurs) and Gobert (Jazz) are both French; the others are from three other countries.
  const r = roster("Tony Parker", "Steve Nash", "Giannis Antetokounmpo", "Dirk Nowitzki", "Rudy Gobert");
  assert.deepEqual(chemistryBonuses(r, "international"), [2, 0, 0, 0, 2]);
  assert.deepEqual(chemistryBonuses(r, "hall-of-fame"), [0, 0, 0, 0, 0]);
  assert.deepEqual(chemistryBonuses(r), [0, 0, 0, 0, 0]);
});

test("one player from a country is not a country group", () => {
  const r = roster("Tony Parker", "Steve Nash", "Giannis Antetokounmpo", "Dirk Nowitzki", "Hakeem Olajuwon");
  assert.deepEqual(chemistryBonuses(r, "international"), [0, 0, 0, 0, 0]);
});

test("team and country chemistry don't stack: each player gets the bigger of the two", () => {
  // Parker and Wembanyama are Spurs and French: +2, not +4.
  const pair = roster("Tony Parker", "Steve Nash", "Giannis Antetokounmpo", "Dirk Nowitzki", "Victor Wembanyama");
  assert.deepEqual(chemistryBonuses(pair, "international"), [2, 0, 0, 0, 2]);

  // Spurs trio (Parker, Ginobili, Duncan) plus Gobert: Parker is in the trio (+3) and
  // the French pair with Gobert (+2), so he keeps +3; Gobert has only the pair (+2).
  const mixed = roster("Tony Parker", "Manu Ginobili", "Giannis Antetokounmpo", "Tim Duncan", "Rudy Gobert");
  assert.deepEqual(chemistryBonuses(mixed, "international"), [3, 3, 0, 3, 2]);
});

test("single-franchise pools (team legends) turn chemistry off", () => {
  const r = roster("Magic Johnson", "Kobe Bryant", "Elgin Baylor", "Anthony Davis", "Kareem Abdul-Jabbar");
  assert.deepEqual(chemistryBonuses(r, "lakers-legends"), [0, 0, 0, 0, 0]);
  assert.equal(chemistryBoost(r, "lakers-legends"), 0);
  // A mixed pool keeps it, and so does an unknown pool id.
  assert.deepEqual(chemistryBonuses(r, "hall-of-fame"), [5, 5, 5, 5, 5]);
  assert.deepEqual(chemistryBonuses(r, "no-such-pool"), [5, 5, 5, 5, 5]);
});

test("chemistryBoost is exactly the per-slot bonuses added up and spread over the roster", () => {
  const cases: [Roster, string | undefined][] = [
    [roster(...NO_CHEM), undefined],
    [roster("Magic Johnson", "Kobe Bryant", "Scottie Pippen", "Dennis Rodman", "Hakeem Olajuwon"), "hall-of-fame"],
    [roster("Tony Parker", "Manu Ginobili", "Giannis Antetokounmpo", "Tim Duncan", "Rudy Gobert"), "international"],
    [roster("Tony Parker", "Manu Ginobili", "Giannis Antetokounmpo", "Tim Duncan", "Rudy Gobert"), "hall-of-fame"],
    [roster("Magic Johnson", null, "Kobe Bryant", null, null), "lakers-legends"],
  ];
  for (const [r, cat] of cases) {
    const bonuses = chemistryBonuses(r, cat);
    assert.equal(bonuses.length, r.length);
    assert.ok(Math.abs(chemistryBoost(r, cat) - sum(bonuses) / r.length) < 1e-9, String(cat));
  }
});

test("teammatePairs lists only franchises with two or more players, with their slots", () => {
  const r = roster("Magic Johnson", "Kobe Bryant", "Scottie Pippen", "Kevin Garnett", "Kareem Abdul-Jabbar");
  const pairs = teammatePairs(r);
  assert.deepEqual(Array.from(pairs.keys()), ["Lakers"]);
  assert.deepEqual(pairs.get("Lakers"), { team: "Lakers", count: 3, slots: [0, 1, 4] });
  assert.equal(teammatePairs(roster(...NO_CHEM)).size, 0);
  assert.equal(teammatePairs([null, null, null, null, null]).size, 0);
});

test("teammatePairs adds country groups in the International pool only", () => {
  const r = roster("Tony Parker", "Steve Nash", "Giannis Antetokounmpo", "Dirk Nowitzki", "Rudy Gobert");
  const intl = teammatePairs(r, "international");
  assert.deepEqual(intl.get("country:France"), { team: "France", count: 2, slots: [0, 4] });
  assert.equal(teammatePairs(r, "hall-of-fame").size, 0);
});

test("wouldCreateChemistry counts teammates already on the roster", () => {
  const r = roster("Magic Johnson", null, null, null, "Kareem Abdul-Jabbar");
  assert.deepEqual(wouldCreateChemistry(player("Kobe Bryant"), r), { hasTeammate: true, teammateCount: 2 });
  assert.deepEqual(wouldCreateChemistry(player("Stephen Curry"), r), { hasTeammate: false, teammateCount: 0 });
  assert.deepEqual(wouldCreateChemistry(player("Stephen Curry"), [null, null, null, null, null]), {
    hasTeammate: false,
    teammateCount: 0,
  });
});

test("wouldCreateChemistry counts countrymen only in the International pool, taking the bigger count", () => {
  const r = roster("Tony Parker", null, "Victor Wembanyama", null, null);
  const gobert = player("Rudy Gobert");
  assert.deepEqual(wouldCreateChemistry(gobert, r, "international"), { hasTeammate: true, teammateCount: 2 });
  assert.deepEqual(wouldCreateChemistry(gobert, r, "hall-of-fame"), { hasTeammate: false, teammateCount: 0 });
  // Ginobili: Spurs teammate of both (2), Argentine with neither.
  assert.deepEqual(wouldCreateChemistry(player("Manu Ginobili"), r, "international"), {
    hasTeammate: true,
    teammateCount: 2,
  });
});

test("team and country codes use the known abbreviation, else the first three letters", () => {
  assert.equal(teamAbbrev("Lakers"), "LAL");
  assert.equal(teamAbbrev("SuperSonics/Thunder"), "OKC");
  assert.equal(teamAbbrev("Stags"), "STA");
  assert.equal(countryCode("France"), "FRA");
  assert.equal(countryCode("U.S. Virgin Islands"), "VIR");
  assert.equal(countryCode("Brazil"), "BRA");
});

// ── Box scores ───────────────────────────────────────────────────────

const standardTeam = (r: Roster): BoxTeam => ({ roster: r, slotLabels: ROSTER_POSITIONS, penalty: penaltyForSlot });

/** Many games with varied finals, so hash-based box scores vary game to game. */
function manyGames(n: number): { game: number; userScore: number; cpuScore: number }[] {
  return Array.from({ length: n }, (_, i) => ({
    game: (i % SERIES_GAMES) + 1,
    userScore: 95 + (i % 31),
    cpuScore: 96 + ((i * 7) % 29),
  }));
}

function checkTeamBox(box: GameBox["user"], score: number, r: Roster, quarters: boolean) {
  assert.equal(box.pts, score);
  assert.equal(sum(box.lines.map((l) => l.pts)), score, "player points add up to the score");
  assert.equal(sum(box.lines.map((l) => l.reb)), box.reb, "rebounds add up");
  assert.equal(sum(box.lines.map((l) => l.ast)), box.ast, "assists add up");
  const names = r.filter((e): e is RosterEntry => !!e).map((e) => e.player.name);
  assert.deepEqual(
    box.lines.map((l) => l.name),
    names,
    "every rostered player has a line",
  );
  for (const l of box.lines) {
    for (const v of [l.pts, l.reb, l.ast]) assert.ok(Number.isInteger(v) && v >= 0, `${l.name}: ${v}`);
  }
  if (quarters) {
    assert.ok(box.quarters);
    assert.equal(box.quarters.length, 4);
    assert.equal(sum(box.quarters), score, "quarters add up to the final");
    for (const q of box.quarters) assert.ok(Number.isInteger(q) && q >= 0);
  } else {
    assert.equal(box.quarters, null);
  }
}

test("a simulated series' box scores add up: points, rebounds, assists and quarters match the totals", () => {
  const user = roster(...NO_CHEM);
  const cpu = roster(...OPPONENT);
  const series = withSeed("box-1", () => simulateSeries(user, cpu, "hall-of-fame"));
  const boxes = seriesBoxScores(series.games, standardTeam(user), standardTeam(cpu));
  assert.equal(boxes.length, series.games.length);
  boxes.forEach((b, i) => {
    const g = series.games[i];
    assert.equal(b.game, g.game);
    checkTeamBox(b.user, g.userScore, user, true);
    checkTeamBox(b.cpu, g.cpuScore, cpu, true);
    assert.deepEqual(
      b.user.lines.map((l) => l.slot),
      [...ROSTER_POSITIONS],
    );
  });
});

test("box scores hold up over many different finals", () => {
  const user = roster(...NO_CHEM);
  const cpu = roster(...OPPONENT);
  const games = manyGames(150);
  const boxes = seriesBoxScores(games, standardTeam(user), standardTeam(cpu));
  boxes.forEach((b, i) => {
    checkTeamBox(b.user, games[i].userScore, user, true);
    checkTeamBox(b.cpu, games[i].cpuScore, cpu, true);
  });
});

test("the same game always produces the same box score", () => {
  const user = roster(...NO_CHEM);
  const cpu = roster(...OPPONENT);
  const games = manyGames(7);
  const a = seriesBoxScores(games, standardTeam(user), standardTeam(cpu));
  const b = seriesBoxScores(games, standardTeam(user), standardTeam(cpu));
  assert.deepEqual(a, b);
  // And a different final gives a different split.
  const c = seriesBoxScores(
    games.map((g) => ({ ...g, userScore: g.userScore + 1 })),
    standardTeam(user),
    standardTeam(cpu),
  );
  assert.notDeepEqual(
    a.map((x) => x.user.lines),
    c.map((x) => x.user.lines),
  );
});

test("empty roster slots get no box score line", () => {
  const user = roster("Stephen Curry", null, "Kevin Durant", null, "Hakeem Olajuwon");
  const cpu = roster(...OPPONENT);
  const [b] = seriesBoxScores([{ game: 1, userScore: 101, cpuScore: 99 }], standardTeam(user), standardTeam(cpu));
  checkTeamBox(b.user, 101, user, true);
  assert.deepEqual(
    b.user.lines.map((l) => l.slot),
    ["PG", "SF", "C"],
  );
});

test("a team with nobody on it shows its score with no lines", () => {
  const empty: Roster = [null, null, null, null, null];
  const [b] = seriesBoxScores([{ game: 1, userScore: 90, cpuScore: 80 }], standardTeam(empty), standardTeam(empty));
  assert.deepEqual(b.user.lines, []);
  assert.equal(b.user.pts, 90);
});

/** Average per-game stat for one player name over many games. */
function average(boxes: GameBox[], name: string, stat: "pts" | "reb" | "ast"): number {
  const vals = boxes.map((b) => b.user.lines.find((l) => l.name === name)![stat]);
  return sum(vals) / vals.length;
}

test("a better player scores more on average than a weaker teammate", () => {
  // Jordan (99) and Fizer (66), both in natural slots.
  const user = roster("Rajon Rondo", "Michael Jordan", "Elgin Baylor", "Marcus Fizer", "Bill Russell");
  const boxes = seriesBoxScores(manyGames(200), standardTeam(user), standardTeam(roster(...OPPONENT)));
  assert.ok(average(boxes, "Michael Jordan", "pts") > 2 * average(boxes, "Marcus Fizer", "pts"));
  assert.ok(average(boxes, "Michael Jordan", "pts") > average(boxes, "Rajon Rondo", "pts"));
});

test("a player out of position scores less than the same player in his natural slot", () => {
  const games = manyGames(200);
  const cpu = standardTeam(roster(...OPPONENT));
  const natural = seriesBoxScores(
    games,
    standardTeam(roster("Rajon Rondo", "Michael Jordan", "Elgin Baylor", "Marcus Fizer", "Bill Russell")),
    cpu,
  );
  // Russell (C) and Rondo (PG) swap ends of the floor.
  const swapped = seriesBoxScores(
    games,
    standardTeam(roster("Bill Russell", "Michael Jordan", "Elgin Baylor", "Marcus Fizer", "Rajon Rondo")),
    cpu,
  );
  assert.ok(average(natural, "Bill Russell", "pts") > average(swapped, "Bill Russell", "pts") + 1);
});

test("centers collect more rebounds and point guards more assists", () => {
  const user = roster("Rajon Rondo", "Michael Jordan", "Elgin Baylor", "Marcus Fizer", "Bill Russell");
  const boxes = seriesBoxScores(manyGames(200), standardTeam(user), standardTeam(roster(...OPPONENT)));
  assert.ok(average(boxes, "Bill Russell", "reb") > 1.5 * average(boxes, "Rajon Rondo", "reb"));
  assert.ok(average(boxes, "Rajon Rondo", "ast") > 1.5 * average(boxes, "Bill Russell", "ast"));
});

test("Blacktop box scores have no quarters and fewer boards and assists than a full game", () => {
  const user = roster("Stephen Curry", "Kevin Durant", "Hakeem Olajuwon");
  const cpu = roster("Isiah Thomas", "Dominique Wilkins", "Joel Embiid");
  const team = (r: Roster): BoxTeam => ({ roster: r, slotLabels: BLACKTOP_POSITIONS });
  const games = Array.from({ length: 50 }, (_, i) => ({ game: 1, userScore: 21, cpuScore: 10 + (i % 11) }));
  const bt = seriesBoxScores(games, team(user), team(cpu), { quarters: false, scale: "blacktop" });
  const full = seriesBoxScores(games, team(user), team(cpu));
  bt.forEach((b, i) => checkTeamBox(b.user, games[i].userScore, user, false));
  const avg = (bs: GameBox[], k: "reb" | "ast") => sum(bs.map((b) => b.user[k])) / bs.length;
  assert.ok(avg(bt, "reb") < avg(full, "reb"));
  assert.ok(avg(bt, "ast") < avg(full, "ast"));
});

test("apportion splits a total into whole shares that add up exactly", () => {
  assert.deepEqual(apportion(10, [1, 1, 1]), [4, 3, 3]);
  assert.equal(sum(apportion(101, [0.3, 2.7, 1.1, 0.9, 5])), 101);
  assert.deepEqual(apportion(0, [1, 2]), [0, 0]);
  assert.deepEqual(apportion(7, [0, 0]), [0, 0]);
});

test("topScorer picks the line with the most points, or null for an empty team", () => {
  const user = roster(...NO_CHEM);
  const [b] = seriesBoxScores([{ game: 3, userScore: 112, cpuScore: 104 }], standardTeam(user), standardTeam(user));
  const top = topScorer(b.user)!;
  assert.equal(top.pts, Math.max(...b.user.lines.map((l) => l.pts)));
  assert.equal(topScorer({ lines: [], quarters: null, pts: 0, reb: 0, ast: 0 }), null);
});

// ── draftBoxScores ───────────────────────────────────────────────────

test("draftBoxScores gives one box score per game of the series, matching each final", () => {
  const user = roster(...NO_CHEM);
  const cpu = roster(...OPPONENT);
  const series = withSeed("dbox", () => simulateSeries(user, cpu));
  const boxes = draftBoxScores({ userRoster: user, cpuRoster: cpu }, series.games);
  assert.equal(boxes.length, series.games.length);
  boxes.forEach((b, i) => {
    const g = series.games[i];
    assert.equal(b.game, g.game);
    checkTeamBox(b.user, g.userScore, user, true);
    checkTeamBox(b.cpu, g.cpuScore, cpu, true);
  });
  assert.deepEqual(
    boxes[0].user.lines.map((l) => l.slot),
    [...getDraftRules("standard").slotLabels],
  );
});

test("draftBoxScores uses custom slot labels when given", () => {
  const user = roster(...NO_CHEM);
  const labels = ["A", "B", "C", "D", "E"];
  const [b] = draftBoxScores(
    { userRoster: user, cpuRoster: user },
    [{ game: 1, userScore: 100, cpuScore: 90 }],
    labels,
  );
  assert.deepEqual(
    b.user.lines.map((l) => l.slot),
    labels,
  );
});

test("Blacktop drafts get box scores without quarters", () => {
  const user = roster("Stephen Curry", "Kevin Durant", "Hakeem Olajuwon");
  const cpu = roster("Isiah Thomas", "Dominique Wilkins", "Joel Embiid");
  const games = [{ game: 1, userScore: 21, cpuScore: 17 }];
  const [b] = draftBoxScores({ userRoster: user, cpuRoster: cpu, rules: "blacktop" }, games);
  checkTeamBox(b.user, 21, user, false);
  checkTeamBox(b.cpu, 17, cpu, false);
  assert.deepEqual(
    b.user.lines.map((l) => l.slot),
    [...BLACKTOP_POSITIONS],
  );
});

// Two distinct 13-man Full GM rosters from the player list.
const GM_USER: Roster = P.slice(0, GM_ROSTER_SIZE).map((p) => entry(p));
const GM_CPU: Roster = P.slice(GM_ROSTER_SIZE, 2 * GM_ROSTER_SIZE).map((p) => entry(p));

test("Full GM box scores give the starters more minutes, so the star outscores the 13th man", () => {
  const games = manyGames(100);
  const boxes = draftBoxScores({ userRoster: GM_USER, cpuRoster: GM_CPU, rules: "full-gm" }, games);
  boxes.forEach((b, i) => checkTeamBox(b.user, games[i].userScore, GM_USER, true));
  assert.deepEqual(
    boxes[0].user.lines.map((l) => l.slot),
    [...GM_POSITIONS],
  );
  const avgSlot = (slot: string) =>
    sum(boxes.map((b) => b.user.lines.find((l) => l.slot === slot)!.pts)) / boxes.length;
  const starterAvg = sum(["PG", "SG", "SF", "PF", "C"].map(avgSlot)) / 5;
  assert.ok(starterAvg > 3 * avgSlot("13th"));
});

// ── X-Factor series ──────────────────────────────────────────────────

function xfDraft(
  user: Roster,
  cpu: Roster,
  traits: Record<number, PlayerTrait>,
  opts: { rules?: DraftState["rules"]; category?: string; economyBudget?: number } = {},
): DraftState {
  return {
    category: opts.category ?? "hall-of-fame",
    pool: [],
    queue: [],
    currentPlayer: null,
    userBudget: 3,
    cpuBudget: 3,
    userRoster: user,
    cpuRoster: cpu,
    phase: "done",
    reveal: null,
    pendingEntry: null,
    placementOptions: null,
    tieCounts: {},
    autoAward: null,
    history: [],
    humans: ["user"],
    pendingSide: null,
    difficulty: "medium",
    rules: opts.rules,
    economyBudget: opts.economyBudget,
    xfactor: { traits },
  };
}

/** Every player on `r` carries trait `id`, firing `chance`% of games. */
function traitsFor(r: Roster, id: string, chance: number): Record<number, PlayerTrait> {
  const out: Record<number, PlayerTrait> = {};
  for (const e of r) if (e) out[e.player.id] = { id, chance };
  return out;
}

const SEEDS = Array.from({ length: 120 }, (_, i) => `xf-seed-${i}`);

function userWinRate(state: DraftState): number {
  const wins = SEEDS.filter((s) => withSeed(s, () => xfactorSeries(state, "xf")).winner === "user").length;
  return wins / SEEDS.length;
}

test("an X-Factor series ends when a side reaches four wins, within seven games", () => {
  const user = roster(...NO_CHEM);
  const cpu = roster(...OPPONENT);
  const traits = { ...traitsFor(user, "wild-card", 50), ...traitsFor(cpu, "hot-hand", 30) };
  for (const s of SEEDS.slice(0, 40)) {
    const r = withSeed(s, () => xfactorSeries(xfDraft(user, cpu, traits), "xf"));
    assert.ok(r.games.length >= WINS_TO_TAKE_SERIES && r.games.length <= SERIES_GAMES);
    assert.equal(r.userWins + r.cpuWins, r.games.length);
    assert.equal(r.userWins, r.games.filter((g) => g.userWin).length);
    assert.equal(Math.max(r.userWins, r.cpuWins), WINS_TO_TAKE_SERIES);
    // The deciding game is the last one played.
    assert.equal(r.games[r.games.length - 1].userWin, r.winner === "user");
    assert.equal(r.winner, r.userWins === WINS_TO_TAKE_SERIES ? "user" : "cpu");
    r.games.forEach((g, i) => {
      assert.equal(g.game, i + 1);
      assert.equal(g.userWin, g.userScore > g.cpuScore);
    });
    // One list of trait events per game played, for the results page.
    assert.ok(r.xfactor);
    assert.equal(r.xfactor.length, r.games.length);
  }
});

test("the same seed plays the same X-Factor series", () => {
  const user = roster(...NO_CHEM);
  const cpu = roster(...OPPONENT);
  const traits = { ...traitsFor(user, "wild-card", 50), ...traitsFor(cpu, "cold-streak", 40) };
  const a = withSeed("same", () => xfactorSeries(xfDraft(user, cpu, traits), "xf"));
  const b = withSeed("same", () => xfactorSeries(xfDraft(user, cpu, traits), "xf"));
  assert.deepEqual(a, b);
});

test("when no trait fires, an X-Factor series plays exactly like the plain series", () => {
  const user = roster(...NO_CHEM);
  const cpu = roster(...OPPONENT);
  const traits = { ...traitsFor(user, "hot-hand", 0), ...traitsFor(cpu, "crashing-out", 0) };
  for (const s of SEEDS.slice(0, 20)) {
    const xf = withSeed(s, () => xfactorSeries(xfDraft(user, cpu, traits), "sim"));
    const plain = withSeed(s, () => simulateSeries(user, cpu, "hall-of-fame"));
    assert.deepEqual(xf.games, plain.games);
    assert.equal(xf.winner, plain.winner);
    assert.ok(xf.xfactor!.every((events) => events.length === 0));
  }
});

test("a buff that always fires wins the user more series; a nerf that always fires loses more", () => {
  const user = roster(...NO_CHEM);
  const cpu = roster(...OPPONENT);
  const baseline = userWinRate(xfDraft(user, cpu, {}));
  const buffed = userWinRate(xfDraft(user, cpu, traitsFor(user, "hot-hand", 100)));
  const nerfed = userWinRate(xfDraft(user, cpu, traitsFor(user, "crashing-out", 100)));
  assert.ok(buffed >= baseline + 0.15, `buffed ${buffed} vs baseline ${baseline}`);
  assert.ok(nerfed <= baseline - 0.3, `nerfed ${nerfed} vs baseline ${baseline}`);
});

test("a buff that hits the opponent (Lockdown on their best player) helps the side that has it", () => {
  const user = roster(...NO_CHEM);
  const cpu = roster(...OPPONENT);
  const baseline = userWinRate(xfDraft(user, cpu, {}));
  // CPU's whole team locks down the user's best player every game.
  const locked = userWinRate(xfDraft(user, cpu, traitsFor(cpu, "lockdown", 100)));
  assert.ok(locked <= baseline - 0.15, `locked ${locked} vs baseline ${baseline}`);
});

test("a trait that always fires shows up in every game's events, on the right side", () => {
  const user = roster(...NO_CHEM);
  const cpu = roster(...OPPONENT);
  const r = withSeed("events", () => xfactorSeries(xfDraft(user, cpu, traitsFor(user, "hot-hand", 100)), "xf"));
  for (const events of r.xfactor!) {
    assert.equal(events.length, 5);
    assert.ok(events.every((e) => e.side === "user" && e.trait === "hot-hand"));
  }
});

test("a game-specific trait fires only in its games (Slow Starter: Games 1–2)", () => {
  const user = roster(...NO_CHEM);
  const cpu = roster(...OPPONENT);
  const r = withSeed("slow", () => xfactorSeries(xfDraft(user, cpu, traitsFor(user, "slow-starter", 100)), "xf"));
  r.xfactor!.forEach((events, i) => {
    assert.equal(events.length, i < 2 ? 5 : 0, `game ${i + 1}`);
  });
});

test("an X-Factor Blacktop series is a single game, and the result says who won it", () => {
  const user = roster("Stephen Curry", "Kevin Durant", "Hakeem Olajuwon");
  const cpu = roster("Isiah Thomas", "Dominique Wilkins", "Joel Embiid");
  const traits = traitsFor(user, "wild-card", 50);
  let userWon = 0;
  for (const s of SEEDS.slice(0, 40)) {
    const r = withSeed(s, () =>
      xfactorSeries(xfDraft(user, cpu, traits, { rules: "blacktop", economyBudget: 15 }), "xf"),
    );
    assert.equal(r.games.length, 1);
    const g = r.games[0];
    assert.equal(g.userWin, g.userScore > g.cpuScore);
    assert.equal(r.winner, g.userWin ? "user" : "cpu");
    assert.equal(r.userWins, g.userWin ? 1 : 0);
    assert.equal(r.cpuWins, g.userWin ? 0 : 1);
    assert.equal(r.xfactor!.length, 1);
    if (g.userWin) userWon++;
  }
  // Not a fixed outcome.
  assert.ok(userWon > 0 && userWon < 40);
});

test("an X-Factor Full GM series is best of seven and names each side's stars", () => {
  const traits = traitsFor(GM_USER, "hot-hand", 30);
  for (const s of SEEDS.slice(0, 10)) {
    const r = withSeed(s, () =>
      xfactorSeries(xfDraft(GM_USER, GM_CPU, traits, { rules: "full-gm", economyBudget: 100 }), "xf"),
    ) as ReturnType<typeof xfactorSeries> & { userStars?: { starIndex: number }; cpuStars?: { starIndex: number } };
    assert.ok(r.games.length >= WINS_TO_TAKE_SERIES && r.games.length <= SERIES_GAMES);
    assert.equal(Math.max(r.userWins, r.cpuWins), WINS_TO_TAKE_SERIES);
    assert.equal(r.userWins + r.cpuWins, r.games.length);
    assert.equal(r.xfactor!.length, r.games.length);
    assert.ok(r.userStars && r.userStars.starIndex >= 0 && r.userStars.starIndex < GM_ROSTER_SIZE);
    assert.ok(r.cpuStars && r.cpuStars.starIndex >= 0 && r.cpuStars.starIndex < GM_ROSTER_SIZE);
  }
});
