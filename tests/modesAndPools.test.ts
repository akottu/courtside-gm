import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  BLACKTOP_BUDGET,
  BLACKTOP_POOL_SIZE,
  BLACKTOP_POSITION_LABELS,
  BLACKTOP_POSITIONS,
  BLACKTOP_ROSTER_SIZE,
  blacktopPenalty,
  blacktopSlotPosition,
  blacktopTeamStrength,
  optimalBlacktopAssignment,
  simulateBlacktopGame,
  simulateBlacktopSeries,
} from "@/domain/modes/blacktop";
import {
  CO_STAR_MULTIPLIER,
  designateStars,
  FACILITY_TIERS,
  facilityFor,
  GM_BUDGET,
  GM_POOL_SIZE,
  GM_POSITION_LABELS,
  GM_POSITIONS,
  GM_ROSTER_SIZE,
  GM_SLOT_WEIGHTS,
  gmImpact,
  gmPenalty,
  gmTeamStrength,
  seatGm,
  simulateGmSeries,
  STAR_MULTIPLIER,
} from "@/domain/modes/fullGm";
import {
  CPU_RATED_MODES,
  createMatchDraft,
  createSoloModeDraft,
  deficitBudget,
  GAME_MODES,
  gameMode,
  GROUP_RATED_MODES,
  isGameMode,
  modeStrength,
  RATED_MODE_IDS,
  RATING_BOARDS,
  seriesTitle,
  simulateMatchSeries,
  startingBudgets,
  SUNK_COST_BUDGET,
  type GameModeId,
  PUZZLE_RATED_MODES,
} from "@/domain/modes/modes";
import { expandPackageRoster } from "@/domain/modes/packageDeal";
import { simulateSeries, teamStrength } from "@/domain/simulation/simulation";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { allPoolIds, drawPool, getPool, isValidPoolId, poolName, poolSize } from "@/domain/players/pools";
import { pickRandomPool, viablePools } from "@/domain/players/randomPool";
import { POOL_GROUPS } from "@/domain/players/poolGroups";
import { poolPage, poolPages } from "@/domain/players/poolPages";
import { cleanFillerName, FILLER_IDS, isFiller, trimFillers } from "@/domain/pvp/fillers";
import { BOT_IDS } from "@/domain/pvp/bots";
import { shortName } from "@/domain/account/gmName";
import { RECAP_FORMATS, recapFormatOf, recapPlayers, splitRecap } from "@/domain/recap/recapShared";
import { getDraftRules } from "@/domain/draft/draftRules";
import { SERIES_GAMES, WINS_TO_TAKE_SERIES } from "@/domain/simulation/simulation";
import { withSeed } from "@/domain/rng";
import { DEFAULT_POOL, ROSTER_SIZE, STARTING_BUDGET, type Player, type Roster, type RosterEntry } from "@/domain/types";

// ── Helpers ─────────────────────────────────────────────────────────

let nextId = 95000;
/** A made-up player with its own team, so chemistry stays out of the way. */
function player(rating: number, positions: string[], name = `P${nextId}`): Player {
  const id = nextId++;
  return { id, name, number: 1, positions, era: "2020s", teams: [`Team${id}`], rating, accolades: [], categories: [] };
}
const entry = (p: Player, paid = 0): RosterEntry => ({ player: p, paid, userBid: 0, cpuBid: 0 });
const roster = (players: Player[]): Roster => players.map((p) => entry(p));

const blacktopTeam = (rating: number): Roster =>
  roster([player(rating, ["PG"]), player(rating, ["SF"]), player(rating, ["C"])]);

/** A full 13-man roster, every starter at their natural position. */
function gmTeam(rating: number): Roster {
  const starters = ["PG", "SG", "SF", "PF", "C"].map((pos) => player(rating, [pos]));
  const bench = Array.from({ length: GM_ROSTER_SIZE - 5 }, () => player(rating - 10, ["SF"]));
  return roster([...starters, ...bench]);
}

// ── Blacktop ────────────────────────────────────────────────────────

test("Blacktop: one slot per position, each with a label", () => {
  assert.equal(BLACKTOP_POSITIONS.length, BLACKTOP_ROSTER_SIZE);
  BLACKTOP_POSITIONS.forEach((pos, i) => {
    assert.equal(blacktopSlotPosition(i), pos);
    assert.ok(BLACKTOP_POSITION_LABELS[pos], `label for ${pos}`);
  });
  assert.equal(BLACKTOP_POOL_SIZE, BLACKTOP_ROSTER_SIZE * 2, "the pool holds one roster per team");
});

test("Blacktop: a natural fit costs nothing, one step away costs 2, two steps cost 5", () => {
  const [g, w, b] = [0, 1, 2];
  assert.equal(blacktopPenalty(["PG"], g), 0);
  assert.equal(blacktopPenalty(["SG"], g), 0);
  assert.equal(blacktopPenalty(["SF"], w), 0);
  assert.equal(blacktopPenalty(["PF"], b), 0);
  assert.equal(blacktopPenalty(["C"], b), 0);
  assert.equal(blacktopPenalty(["SF"], g), 2);
  assert.equal(blacktopPenalty(["PG"], w), 2);
  assert.equal(blacktopPenalty(["C"], w), 2);
  assert.equal(blacktopPenalty(["PG"], b), 5);
  assert.equal(blacktopPenalty(["C"], g), 5);
  assert.equal(blacktopPenalty(["PG", "C"], b), 0, "any of a player's positions counts");
});

test("Blacktop: the best seating puts each player at their natural spot", () => {
  const big = player(80, ["C"]);
  const guard = player(80, ["PG"]);
  const wing = player(80, ["SF"]);
  const seat = optimalBlacktopAssignment([big, guard, wing]);
  assert.deepEqual([...seat].sort(), [0, 1, 2], "every player gets exactly one slot");
  assert.deepEqual(
    seat.map((i) => [big, guard, wing][i]),
    [guard, wing, big],
  );
  assert.deepEqual(optimalBlacktopAssignment([]), []);
});

test("Blacktop: team strength drops when players are out of position", () => {
  const natural = blacktopTeamStrength(blacktopTeam(85));
  const p = blacktopTeam(85).map((e) => e!.player);
  const flipped = blacktopTeamStrength(roster([p[2], p[1], p[0]])); // big at guard, guard at big
  assert.ok(flipped < natural);
  assert.ok(blacktopTeamStrength(blacktopTeam(90)) > blacktopTeamStrength(blacktopTeam(80)));
});

test("Blacktop: a game ends as soon as one team reaches 21, with only 1s and 2s", () => {
  for (let i = 0; i < 40; i++) {
    const r = withSeed(`bt-game-${i}`, () => simulateBlacktopGame(70 + (i % 25), 95 - (i % 25), 1));
    const hi = Math.max(r.userScore, r.cpuScore);
    const lo = Math.min(r.userScore, r.cpuScore);
    assert.ok(hi === 21 || hi === 22, `winner has ${hi}: 21, or 22 off a 2 from 20`);
    assert.ok(lo < 21, `loser has ${lo}`);
    assert.equal(r.userWin, r.userScore > r.cpuScore);
    assert.equal(r.game, 1);
  }
});

test("Blacktop: one game per series, and the scoreboard agrees with the winner", () => {
  for (let i = 0; i < 30; i++) {
    const s = withSeed(`bt-series-${i}`, () => simulateBlacktopSeries(blacktopTeam(85), blacktopTeam(83)));
    assert.equal(s.games.length, 1);
    assert.equal(s.userWins + s.cpuWins, 1);
    const [g] = s.games;
    assert.equal(g.userWin, s.winner === "user");
    assert.equal(g.userScore > g.cpuScore, s.winner === "user");
    assert.ok(Math.max(g.userScore, g.cpuScore) >= 21);
  }
});

test("Blacktop: the same seed plays the same game", () => {
  const a = withSeed("bt-same", () => simulateBlacktopSeries(blacktopTeam(85), blacktopTeam(80)));
  const b = withSeed("bt-same", () => simulateBlacktopSeries(blacktopTeam(85), blacktopTeam(80)));
  assert.deepEqual(a, b);
});

test("Blacktop: a clearly better team wins most games, from either side", () => {
  const strong = blacktopTeam(92);
  const weak = blacktopTeam(72);
  let userWins = 0;
  let cpuWins = 0;
  const N = 100;
  for (let i = 0; i < N; i++) {
    if (withSeed(`bt-odds-${i}`, () => simulateBlacktopSeries(strong, weak)).winner === "user") userWins++;
    if (withSeed(`bt-odds-cpu-${i}`, () => simulateBlacktopSeries(weak, strong)).winner === "cpu") cpuWins++;
  }
  assert.ok(userWins > N * 0.7, `strong user won ${userWins}/${N}`);
  assert.ok(cpuWins > N * 0.7, `strong cpu won ${cpuWins}/${N}`);
});

// ── Full GM ─────────────────────────────────────────────────────────

test("Full GM: 13 slots, each with a label and a weight; starters count fully and weights only fall", () => {
  assert.equal(GM_POSITIONS.length, GM_ROSTER_SIZE);
  assert.equal(GM_SLOT_WEIGHTS.length, GM_ROSTER_SIZE);
  assert.equal(GM_POOL_SIZE, GM_ROSTER_SIZE * 2);
  for (const pos of GM_POSITIONS) assert.ok(GM_POSITION_LABELS[pos], `label for ${pos}`);
  for (let i = 0; i < 5; i++) assert.equal(GM_SLOT_WEIGHTS[i], 1);
  for (let i = 1; i < GM_SLOT_WEIGHTS.length; i++) assert.ok(GM_SLOT_WEIGHTS[i] <= GM_SLOT_WEIGHTS[i - 1]);
});

test("Full GM: the star is the biggest weighted contributor, then the next two are co-stars", () => {
  const team = gmTeam(80);
  team[2] = entry(player(95, ["SF"])); // best starter
  team[0] = entry(player(90, ["PG"]));
  team[4] = entry(player(88, ["C"]));
  team[12] = entry(player(99, ["SF"])); // best rating, but buried at the end of the bench
  const stars = designateStars(team);
  assert.equal(stars.starIndex, 2);
  assert.deepEqual(stars.coStarIndices, [0, 4]);
  assert.ok(!stars.coStarIndices.includes(12));
});

test("Full GM: empty slots are never stars", () => {
  const team: Roster = Array(GM_ROSTER_SIZE).fill(null);
  team[3] = entry(player(80, ["PF"]));
  team[7] = entry(player(85, ["SF"]));
  const stars = designateStars(team);
  assert.equal(stars.starIndex, 3); // 80 × 1.0 beats 85 × 0.4
  assert.deepEqual(stars.coStarIndices, [7]);
});

test("Full GM: impact is the slot weight, doubled for the star and 1.5x for a co-star", () => {
  const stars = { starIndex: 1, coStarIndices: [0, 5] };
  assert.deepEqual(gmImpact(1, stars), { multiplier: GM_SLOT_WEIGHTS[1] * STAR_MULTIPLIER, role: "star" });
  assert.deepEqual(gmImpact(0, stars), { multiplier: GM_SLOT_WEIGHTS[0] * CO_STAR_MULTIPLIER, role: "costar" });
  assert.deepEqual(gmImpact(5, stars), { multiplier: GM_SLOT_WEIGHTS[5] * CO_STAR_MULTIPLIER, role: "costar" });
  assert.deepEqual(gmImpact(9, stars), { multiplier: GM_SLOT_WEIGHTS[9], role: null });
  assert.equal(STAR_MULTIPLIER, 2);
  assert.equal(CO_STAR_MULTIPLIER, 1.5);
});

test("Full GM: starters pay a position penalty, the bench never does", () => {
  assert.equal(gmPenalty(["PG"], 0), 0);
  assert.ok(gmPenalty(["C"], 0) > gmPenalty(["SG"], 0), "farther from the slot costs more");
  for (let slot = 5; slot < GM_ROSTER_SIZE; slot++) assert.equal(gmPenalty(["C"], slot), 0);
});

test("Full GM: seating fills all 13 slots with the best players starting", () => {
  const players = gmTeam(85).map((e) => e!.player);
  const seated = seatGm([...players].reverse());
  assert.equal(seated.length, GM_ROSTER_SIZE);
  assert.ok(seated.every(Boolean));
  for (let slot = 0; slot < 5; slot++) {
    assert.equal(seated[slot]!.player.rating, 85);
    assert.equal(gmPenalty(seated[slot]!.player.positions, slot), 0);
  }
  assert.equal(new Set(seated.map((e) => e!.player.id)).size, GM_ROSTER_SIZE);
});

test("Full GM: five or fewer players are all seated as starters at their natural spots", () => {
  const players = ["C", "SF", "PG", "PF", "SG"].map((pos) => player(80, [pos]));
  const seated = seatGm(players);
  assert.equal(seated.length, GM_ROSTER_SIZE);
  for (let slot = 0; slot < 5; slot++) assert.equal(gmPenalty(seated[slot]!.player.positions, slot), 0);
  assert.ok(seated.slice(5).every((e) => e === null));
  assert.equal(seatGm(players.slice(0, 2)).filter(Boolean).length, 2);
});

test("Full GM: a better roster is stronger, and an empty one has no strength", () => {
  assert.ok(gmTeamStrength(gmTeam(90)) > gmTeamStrength(gmTeam(80)));
  assert.equal(gmTeamStrength(Array(GM_ROSTER_SIZE).fill(null)), 0);
});

test("Full GM facilities: each tier starts exactly at its price, and a dollar less is the tier below", () => {
  assert.equal(facilityFor(0), FACILITY_TIERS[0]);
  assert.equal(FACILITY_TIERS[0].bonus, 0);
  for (let i = 1; i < FACILITY_TIERS.length; i++) {
    const tier = FACILITY_TIERS[i];
    assert.equal(facilityFor(tier.min), tier, `exactly $${tier.min}`);
    assert.equal(facilityFor(tier.min - 1), FACILITY_TIERS[i - 1], `$${tier.min - 1}`);
    assert.ok(tier.bonus > FACILITY_TIERS[i - 1].bonus, "a pricier tier gives more");
  }
  const top = FACILITY_TIERS[FACILITY_TIERS.length - 1];
  assert.equal(facilityFor(GM_BUDGET), top, "the whole budget left is the top tier");
});

test("Full GM facilities: leftover money adds the facility bonus to the mode's team strength", () => {
  const team = gmTeam(85);
  const base = modeStrength("full-gm", team, DEFAULT_POOL, 0);
  for (const tier of FACILITY_TIERS) {
    const diff = modeStrength("full-gm", team, DEFAULT_POOL, tier.min) - base;
    assert.ok(Math.abs(diff - tier.bonus) < 1e-9, `${tier.name}: +${diff}`);
  }
});

test("Full GM: the series is best-of-7 and stops as soon as a side takes 4", () => {
  for (let i = 0; i < 40; i++) {
    const s = withSeed(`gm-series-${i}`, () => simulateGmSeries(gmTeam(85), gmTeam(84)));
    assert.ok(s.games.length >= WINS_TO_TAKE_SERIES && s.games.length <= SERIES_GAMES);
    assert.equal(Math.max(s.userWins, s.cpuWins), WINS_TO_TAKE_SERIES);
    assert.ok(Math.min(s.userWins, s.cpuWins) < WINS_TO_TAKE_SERIES);
    assert.equal(s.winner, s.userWins > s.cpuWins ? "user" : "cpu");
    assert.equal(s.userWins, s.games.filter((g) => g.userWin).length);
    s.games.forEach((g, n) => {
      assert.equal(g.game, n + 1);
      assert.notEqual(g.userScore, g.cpuScore, "no ties");
      assert.equal(g.userWin, g.userScore > g.cpuScore);
    });
    assert.equal(s.games[s.games.length - 1].userWin, s.winner === "user", "the last game decides it");
  }
});

test("Full GM: the series reports each side's stars", () => {
  const user = gmTeam(85);
  const cpu = gmTeam(80);
  const s = withSeed("gm-stars", () => simulateGmSeries(user, cpu));
  assert.deepEqual(s.userStars, designateStars(user));
  assert.deepEqual(s.cpuStars, designateStars(cpu));
});

test("Full GM: a clearly better roster wins most series", () => {
  let wins = 0;
  const N = 60;
  for (let i = 0; i < N; i++) {
    if (withSeed(`gm-odds-${i}`, () => simulateGmSeries(gmTeam(92), gmTeam(72))).winner === "user") wins++;
  }
  assert.ok(wins > N * 0.7, `strong side won ${wins}/${N}`);
});

// ── Modes registry ──────────────────────────────────────────────────

test("Modes: every mode id is unique and known to isGameMode", () => {
  const ids = GAME_MODES.map((m) => m.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(RATED_MODE_IDS, ids);
  for (const id of ids) assert.ok(isGameMode(id), id);
});

test("Modes: isGameMode rejects anything that isn't a rated mode id", () => {
  for (const bad of [
    "",
    "STANDARD",
    "cpu",
    "pvp_live",
    "gauntlet",
    "playoff-run",
    "falling-price",
    null,
    undefined,
    3,
    {},
  ])
    assert.equal(isGameMode(bad), false, String(bad));
});

test("Modes: every mode has a name, emoji, colour and tagline", () => {
  for (const m of GAME_MODES) {
    assert.ok(m.name.trim(), m.id);
    assert.ok(m.emoji, m.id);
    assert.match(m.color, /^#[0-9a-f]{6}$/i, m.id);
    assert.ok(m.tagline.trim(), m.id);
  }
});

test("Modes: budgets and pool sizes come from each mode's own rules", () => {
  assert.equal(gameMode("standard").budget, STARTING_BUDGET);
  assert.equal(gameMode("standard").poolSize, ROSTER_SIZE * 2);
  assert.equal(gameMode("blacktop").budget, BLACKTOP_BUDGET);
  assert.equal(gameMode("blacktop").poolSize, BLACKTOP_POOL_SIZE);
  assert.equal(gameMode("full-gm").budget, GM_BUDGET);
  assert.equal(gameMode("full-gm").poolSize, GM_POOL_SIZE);
  assert.equal(gameMode("sunk-cost").budget, SUNK_COST_BUDGET);
  assert.equal(gameMode("mystery").sealed, false, "Mystery hides players, so no sealed lists");
});

test("Modes: gameMode finds a mode by id and falls back to Standard for unknown ids", () => {
  for (const m of GAME_MODES) assert.equal(gameMode(m.id), m);
  for (const unknown of ["nope", "", null, undefined]) assert.equal(gameMode(unknown).id, "standard");
});

test("Modes: rating boards are unique and cover the playable, CPU-only and group modes", () => {
  const ids = RATING_BOARDS.map((b) => b.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const m of GAME_MODES.filter((g) => g.available)) assert.ok(ids.includes(m.id), m.id);
  for (const m of [...CPU_RATED_MODES, ...GROUP_RATED_MODES]) assert.ok(ids.includes(m.id), m.id);
  for (const b of RATING_BOARDS) assert.ok(b.name && b.short && b.emoji && b.color, b.id);
});

test("Modes: every mode a saved game can carry is a known mode, and every rated mode can be saved", () => {
  const sql = readFileSync("db/schema/02-games.sql", "utf8");
  const match = sql.match(/games_mode_valid check \(mode in \(([\s\S]*?)\)\)/);
  assert.ok(match, "games_mode_valid constraint found");
  const saved = Array.from(match[1].matchAll(/'([^']+)'/g), (m) => m[1]);
  // Standard games are saved by how they were played; Franchise as "career".
  const howPlayed = new Set(["cpu", "pvp_async", "pvp_live", "career"]);
  const boards = new Set(RATING_BOARDS.map((b) => b.id));
  for (const mode of saved) assert.ok(howPlayed.has(mode) || boards.has(mode), `${mode} is not a known mode`);
  // Puzzle ratings (Perfect Team) are kept with their attempts in puzzle_attempts, not as games.
  const puzzles = new Set<string>(PUZZLE_RATED_MODES.map((m) => m.id));
  for (const mode of saved) assert.ok(!puzzles.has(mode), `${mode} is a puzzle, not a saved game`);
  for (const id of Array.from(boards))
    if (id !== "standard" && !puzzles.has(id)) assert.ok(saved.includes(id), `${id} can't be saved`);
  for (const id of RATED_MODE_IDS.filter((m) => m !== "standard")) assert.ok(isGameMode(id) && saved.includes(id));
});

test("Modes: Deficit's short budget is $10 to $20, and seeded", () => {
  const seen = new Set<number>();
  for (let i = 0; i < 200; i++) {
    const b = withSeed(`deficit-${i}`, deficitBudget);
    assert.ok(Number.isInteger(b) && b >= 10 && b <= 20, `${b}`);
    seen.add(b);
  }
  assert.equal(seen.size, 11, "every amount from $10 to $20 comes up");
  assert.equal(withSeed("deficit-x", deficitBudget), withSeed("deficit-x", deficitBudget));
});

test("Modes: a match draft draws the mode's pool size and budget, and Deficit shorts exactly one side", () => {
  for (const m of GAME_MODES) {
    const d = withSeed(`match-${m.id}`, () => createMatchDraft(m.id, DEFAULT_POOL));
    // Package Deal's poolSize is players; its board is those players in pairs.
    assert.equal(d.pool.length, m.id === "package-deal" ? m.poolSize / 2 : m.poolSize, m.id);
    assert.equal(new Set(d.pool.map((p) => p.id)).size, d.pool.length, `${m.id}: no player twice`);
    assert.deepEqual(d.humans, ["user", "cpu"]);
    const budgets = startingBudgets(d);
    if (m.id === "deficit") {
      const short = Math.min(budgets.user, budgets.cpu);
      assert.equal(Math.max(budgets.user, budgets.cpu), m.budget);
      assert.ok(short >= 10 && short <= 20 && short < m.budget);
    } else {
      assert.deepEqual(budgets, { user: m.budget, cpu: m.budget }, m.id);
    }
  }
});

test("Modes: the four modes that left CPU-only play head-to-head by their own rules", () => {
  const draft = (id: GameModeId) => withSeed(`h2h-${id}`, () => createMatchDraft(id, DEFAULT_POOL));
  assert.equal(draft("second-price").secondPrice, true);
  assert.deepEqual(draft("downhill").downhill, { user: null, cpu: null });
  assert.equal(gameMode("sealed-list").sealedOnly, true, "Sealed List is only ever sealed lists");
  assert.equal(gameMode("downhill").sealed, false, "a list can't know Downhill's cap");
  const pkg = draft("package-deal");
  assert.ok(pkg.packages && pkg.pool.every((p) => pkg.packages![p.id]?.length === 2), "every board entry is a pair");
  // None of the others carries another mode's rule.
  const std = draft("standard");
  assert.equal(std.secondPrice, undefined);
  assert.equal(std.downhill, undefined);
  assert.equal(std.packages, undefined);
});

test("Modes: Package Deal head-to-head plays each side's best five and rates them that way", () => {
  const d = withSeed("h2h-pkg", () => createMatchDraft("package-deal", DEFAULT_POOL));
  const [a, b, c, x, y, z] = d.pool;
  const done = {
    ...d,
    userRoster: [entry(a, 5), entry(b, 5), entry(c, 5)],
    cpuRoster: [entry(x, 5), entry(y, 5), entry(z, 5)],
  };
  const five = expandPackageRoster(done, done.userRoster).roster;
  assert.equal(five.filter(Boolean).length, 5, "six players, the weakest fit cut");
  assert.equal(
    modeStrength("package-deal", done.userRoster, DEFAULT_POOL, 0, done.packages),
    teamStrength(five) + chemistryBoost(five, DEFAULT_POOL),
  );
  const series = withSeed("h2h-pkg-series", () => simulateMatchSeries("package-deal", done));
  const theirs = expandPackageRoster(done, done.cpuRoster).roster;
  const direct = withSeed("h2h-pkg-series", () => simulateSeries(five, theirs, DEFAULT_POOL, "pvp"));
  assert.deepEqual(series, direct, "the series is the two best fives");
});

test("Modes: a solo mode draft is the match draft against the CPU at the chosen level", () => {
  const solo = withSeed("solo", () => createSoloModeDraft("blacktop", DEFAULT_POOL, "pro"));
  const match = withSeed("solo", () => createMatchDraft("blacktop", DEFAULT_POOL));
  assert.equal(solo.difficulty, "pro");
  assert.deepEqual(solo.humans, ["user"]);
  assert.deepEqual(solo.pool, match.pool);
});

test("Modes: starting budgets count back what each side already spent", () => {
  const d = withSeed("match-spent", () => createMatchDraft("standard", DEFAULT_POOL));
  const spent = { ...d, userRoster: [entry(d.pool[0], 7), null, null, null, null], userBudget: d.userBudget - 7 };
  assert.deepEqual(startingBudgets(spent), { user: STARTING_BUDGET, cpu: STARTING_BUDGET });
});

test("Modes: Blacktop's strength is its own sim's strength", () => {
  const team = blacktopTeam(85);
  assert.equal(modeStrength("blacktop", team, DEFAULT_POOL), blacktopTeamStrength(team, DEFAULT_POOL));
});

test("Modes: a Blacktop match is one game on a neutral court; Full GM plays a best-of-7", () => {
  const bt = withSeed("pvp-bt", () => {
    const d = createMatchDraft("blacktop", DEFAULT_POOL);
    return simulateMatchSeries("blacktop", {
      ...d,
      userRoster: roster(d.pool.slice(0, 3)),
      cpuRoster: roster(d.pool.slice(3, 6)),
    });
  });
  assert.equal(bt.games.length, 1);
  assert.equal(bt.games[0].userHomeCourt, false);
  assert.equal(bt.userWins + bt.cpuWins, 1);

  const gm = withSeed("pvp-gm", () => {
    const d = createMatchDraft("full-gm", DEFAULT_POOL);
    return simulateMatchSeries("full-gm", {
      ...d,
      userRoster: seatGm(d.pool.slice(0, GM_ROSTER_SIZE)),
      cpuRoster: seatGm(d.pool.slice(GM_ROSTER_SIZE)),
    });
  });
  assert.equal(Math.max(gm.userWins, gm.cpuWins), WINS_TO_TAKE_SERIES);
  assert.ok(gm.games.length <= SERIES_GAMES);
});

test("Modes: only Blacktop gets its own series title; the rest share one", () => {
  const others = new Set(GAME_MODES.filter((m) => m.id !== "blacktop").map((m) => seriesTitle(m.id)));
  assert.equal(others.size, 1);
  assert.ok(!others.has(seriesTitle("blacktop")));
});

// ── Pools ───────────────────────────────────────────────────────────

test("Pools: every pool id is valid and has at least a Blacktop pool's worth of unique players", () => {
  for (const id of allPoolIds()) {
    assert.ok(isValidPoolId(id), id);
    const players = getPool(id);
    assert.ok(players.length >= BLACKTOP_POOL_SIZE, `${id}: ${players.length}`);
    assert.equal(new Set(players.map((p) => p.id)).size, players.length, `${id}: duplicate players`);
    assert.equal(poolSize(id), players.length);
  }
});

test("Pools: every pool big enough for a standard draft draws a full, distinct draft pool", () => {
  const draft = ROSTER_SIZE * 2;
  for (const id of [...allPoolIds(), "legends"]) {
    if (getPool(id).length < draft) continue;
    const drawn = withSeed(`draw-${id}`, () => drawPool(id));
    assert.equal(drawn.length, draft, id);
    assert.equal(new Set(drawn.map((p) => p.id)).size, draft, `${id}: no player twice`);
  }
  assert.ok(getPool(DEFAULT_POOL).length >= GM_POOL_SIZE, "the default pool works for every mode");
});

test("Pools: Legends is a valid pool with its own name; unknown ids are not valid and have no players", () => {
  assert.ok(isValidPoolId("legends"));
  assert.equal(poolName("legends"), "Legends");
  assert.ok(getPool("legends").length > 0);
  assert.equal(isValidPoolId("no-such-pool"), false);
  assert.deepEqual(getPool("no-such-pool"), []);
  assert.equal(isValidPoolId(""), false);
});

test("Pools: an unnamed id gets a title-cased name with abbreviations upper-case and small words lower-case", () => {
  assert.equal(poolName("best-of-the-nba-mvps"), "Best of the NBA MVPS");
  assert.equal(poolName("the-2k-gang"), "The 2K Gang");
  assert.equal(poolName("x"), "X");
  for (const id of allPoolIds()) assert.ok(poolName(id).trim(), id);
});

test("Pool groups: list only real pools, each once, every pool in a group, and a few full groups", () => {
  const listed = POOL_GROUPS.flatMap((g) => g.pools);
  assert.equal(new Set(listed).size, listed.length, "no pool listed twice");
  for (const id of listed) assert.ok(isValidPoolId(id), id);
  for (const id of allPoolIds()) assert.ok(listed.includes(id), `${id} is in no group`);
  const labels = POOL_GROUPS.map((g) => g.label);
  assert.equal(new Set(labels).size, labels.length);
  for (const g of POOL_GROUPS)
    assert.ok(g.pools.length > 0 && g.pools.length % 6 === 0, `${g.label}: rows come out full`);
  assert.ok(POOL_GROUPS.length <= 8, "the group tabs fit in two rows of four");
});

test("Pool pages: real-NBA pools only, each once, players sorted best first, and a way to unlock each", () => {
  const pages = poolPages();
  const ids = pages.map((p) => p.id);
  assert.ok(pages.length > 0);
  assert.equal(new Set(ids).size, ids.length);
  // Movie and fictional pools have no page: their characters aren't ours to list.
  const skipped = new Set([
    "space-jam",
    "space-jam-2",
    "uncle-drew",
    "like-mike",
    "hustle",
    "blue-chips",
    "fictional-legends",
    "rappers",
  ]);
  for (const p of pages) {
    assert.ok(isValidPoolId(p.id) && !skipped.has(p.id), p.id);
    assert.ok(POOL_GROUPS.find((g) => g.label === p.group)?.pools.includes(p.id), p.id);
    assert.ok(p.name && p.description, p.id);
    assert.ok(p.players.length > 0, p.id);
    for (let i = 1; i < p.players.length; i++) assert.ok(p.players[i - 1].rating >= p.players[i].rating, p.id);
    if (!p.unlock.free) assert.ok(p.unlock.how.trim(), `${p.id} says how to unlock`);
  }
  assert.ok(pages.find((p) => p.id === DEFAULT_POOL)?.unlock.free, "the default pool is free");
});

test("Pool pages: look up one page by id, or null for unknown and skipped pools", () => {
  assert.equal(poolPage(DEFAULT_POOL)?.id, DEFAULT_POOL);
  assert.equal(poolPage("no-such-pool"), null);
  assert.equal(poolPage("space-jam"), null);
});

test("Random pool: viable pools all have enough players, and a pick is one of them", () => {
  const viable = viablePools();
  assert.ok(viable.length > 0);
  for (const id of viable) assert.ok(getPool(id).length >= 10, id);
  for (const id of allPoolIds()) if (getPool(id).length >= 10) assert.ok(viable.includes(id), id);
  for (let i = 0; i < 20; i++) assert.ok(viable.includes(pickRandomPool()));
  const big = viablePools(GM_POOL_SIZE);
  for (let i = 0; i < 20; i++) {
    const id = pickRandomPool(GM_POOL_SIZE);
    assert.ok(big.includes(id) && getPool(id).length >= GM_POOL_SIZE, id);
  }
});

test("Random pool: when no pool is big enough, it falls back to the default pool", () => {
  assert.deepEqual(viablePools(100_000), []);
  assert.equal(pickRandomPool(100_000), DEFAULT_POOL);
});

// ── Fillers ─────────────────────────────────────────────────────────

const human = (n: number) => `human-${n}`;

test("Fillers: the bots are fillers and nobody else is", () => {
  assert.equal(FILLER_IDS.size, BOT_IDS.length);
  for (const id of BOT_IDS) assert.ok(isFiller(id));
  assert.equal(isFiller(human(1)), false);
  assert.equal(isFiller(""), false);
});

test("Fillers: a filler's old 'bot-' prefix is hidden, a person's name is left alone", () => {
  const bot = BOT_IDS[0];
  assert.equal(cleanFillerName(bot, "bot-marcus"), "marcus");
  assert.equal(cleanFillerName(bot, "BOT-marcus"), "marcus");
  assert.equal(cleanFillerName(bot, "marcus"), "marcus");
  assert.equal(cleanFillerName(bot, "robot-x"), "robot-x", "only a leading prefix");
  assert.equal(cleanFillerName(human(1), "bot-jane"), "bot-jane");
  assert.equal(cleanFillerName(bot, ""), "");
});

test("Fillers: trimming keeps every person and only enough of the best-ranked fillers to fill the slots", () => {
  const [b1, b2, b3] = BOT_IDS;
  const rows = [b1, human(1), b2, human(2), b3].map((id) => ({ id }));
  const ids = (slots: number) => trimFillers(rows, (r) => r.id, slots).map((r) => r.id);
  assert.deepEqual(ids(5), [b1, human(1), b2, human(2), b3]);
  assert.deepEqual(ids(3), [b1, human(1), human(2)], "best-ranked filler stays, order kept");
  assert.deepEqual(ids(2), [human(1), human(2)], "people fill the slots, so no fillers");
  assert.deepEqual(ids(1), [human(1), human(2)], "never pushes a person out");
  assert.deepEqual(ids(0), [human(1), human(2)]);
  assert.deepEqual(
    trimFillers([], (r: { id: string }) => r.id, 5),
    [],
  );
});

// ── GM names ────────────────────────────────────────────────────────

test("GM name: first name plus last initial, lower-case", () => {
  assert.equal(shortName("Jane Doe"), "janed");
  assert.equal(shortName("  Jane   Q.   Doe  "), "janed", "extra spaces and middle names ignored");
  assert.equal(shortName("O'Neal Shaquille"), "oneals", "punctuation dropped from the first name");
  assert.equal(shortName("Madonna"), "madonna");
  assert.equal(shortName("LeBron23"), "lebron23");
});

test("GM name: a blank name becomes 'gm'", () => {
  assert.equal(shortName(""), "gm");
  assert.equal(shortName("   "), "gm");
});

// ── Recap helpers ───────────────────────────────────────────────────

test("Recap formats match each mode's roster size and budget", () => {
  assert.deepEqual([RECAP_FORMATS.standard.size, RECAP_FORMATS.standard.budget], [ROSTER_SIZE, STARTING_BUDGET]);
  assert.deepEqual(
    [RECAP_FORMATS.blacktop.size, RECAP_FORMATS.blacktop.budget],
    [BLACKTOP_ROSTER_SIZE, BLACKTOP_BUDGET],
  );
  assert.deepEqual([RECAP_FORMATS["full-gm"].size, RECAP_FORMATS["full-gm"].budget], [GM_ROSTER_SIZE, GM_BUDGET]);
  assert.equal(RECAP_FORMATS.blacktop.single, true, "Blacktop is one game");
  assert.equal(RECAP_FORMATS.standard.single, false);
});

test("Recap format is read from the roster's size, standard for anything else", () => {
  for (const f of ["standard", "blacktop", "full-gm"] as const)
    assert.equal(recapFormatOf({ length: RECAP_FORMATS[f].size }), f);
  assert.equal(recapFormatOf({ length: 0 }), "standard");
  assert.equal(recapFormatOf({ length: 7 }), "standard");
});

test("Recap players: skip empty slots, label each by its slot, and never rate below zero", () => {
  const guard = player(80, ["PG"]);
  const big = player(3, ["C"]);
  const rows = recapPlayers([entry(guard, 6), null, entry(big, 1)]); // 3 slots: Blacktop
  const rules = getDraftRules("blacktop");
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0], {
    name: guard.name,
    positionAssigned: rules.slotLabels[0],
    positions: "PG",
    rating: 80,
    effectiveRating: 80,
    paid: 6,
  });
  assert.equal(rows[1].positionAssigned, rules.slotLabels[2]);
  assert.equal(rows[1].effectiveRating, 3, "a big at Big has no penalty");
  const outOfPlace = recapPlayers([entry(player(3, ["C"])), null, null]);
  assert.equal(outOfPlace[0].effectiveRating, 0, "a 3-rated big at guard floors at 0");
  assert.equal(recapPlayers([entry(player(80, ["PG", "SG"])), null, null])[0].positions, "PG/SG");
});

test("Recap text: a short first line is the headline, cleaned of markdown and quotes", () => {
  assert.deepEqual(splitRecap("Dynasty Denied\nThe story."), { headline: "Dynasty Denied", body: "The story." });
  assert.deepEqual(splitRecap("## Dynasty Denied\nThe story."), { headline: "Dynasty Denied", body: "The story." });
  assert.deepEqual(splitRecap("**Dynasty Denied**\nThe story."), { headline: "Dynasty Denied", body: "The story." });
  assert.deepEqual(splitRecap('Headline: "Dynasty Denied"\nThe story.'), {
    headline: "Dynasty Denied",
    body: "The story.",
  });
  assert.deepEqual(splitRecap("  Dynasty Denied  \n\n  The story.  "), {
    headline: "Dynasty Denied",
    body: "The story.",
  });
});

test("Recap text: old one-paragraph recaps, sentences and long first lines have no headline", () => {
  assert.deepEqual(splitRecap("Just one paragraph."), { headline: null, body: "Just one paragraph." });
  assert.deepEqual(splitRecap("They won it all.\nMore."), { headline: null, body: "They won it all.\nMore." });
  const long = "one two three four five six seven eight nine ten";
  assert.equal(splitRecap(`${long}\nBody`).headline, null);
  assert.equal(splitRecap("Headline only\n   ").headline, null, "a headline needs a story under it");
  assert.deepEqual(splitRecap(""), { headline: null, body: "" });
});
