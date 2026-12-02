/** seriesBoxScores: each game's box score, split from the final scores a series produced. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { BLACKTOP_POSITIONS } from "@/domain/modes/blacktop";
import { penaltyForSlot } from "@/domain/draft/positionPenalty";
import { withSeed } from "@/domain/rng";
import { seriesBoxScores, type BoxTeam, type GameBox, type TeamBox } from "@/domain/simulation/boxScore";
import { SERIES_GAMES, simulateSeries } from "@/domain/simulation/simulation";
import { ROSTER_POSITIONS, type Roster, type RosterEntry } from "@/domain/types";
import { NO_CHEM, OPPONENT, namedRoster, sum } from "../../helpers/draft";

const standardTeam = (r: Roster): BoxTeam => ({ roster: r, slotLabels: ROSTER_POSITIONS, penalty: penaltyForSlot });

/** Many games with varied finals, so hash-based box scores vary game to game. */
function manyGames(n: number) {
  return Array.from({ length: n }, (_, i) => ({
    game: (i % SERIES_GAMES) + 1,
    userScore: 95 + (i % 31),
    cpuScore: 96 + ((i * 7) % 29),
  }));
}

/** Points, rebounds, assists and quarters add up, and every rostered player has a whole-number line. */
function assertAddsUp(box: TeamBox, score: number, roster: Roster, quarters: boolean) {
  assert.equal(box.pts, score);
  assert.equal(sum(box.lines.map((l) => l.pts)), score, "player points add up to the score");
  assert.equal(sum(box.lines.map((l) => l.reb)), box.reb, "rebounds add up");
  assert.equal(sum(box.lines.map((l) => l.ast)), box.ast, "assists add up");
  const names = roster.filter((e): e is RosterEntry => !!e).map((e) => e.player.name);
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

function average(boxes: GameBox[], name: string, stat: "pts" | "reb" | "ast"): number {
  return sum(boxes.map((b) => b.user.lines.find((l) => l.name === name)![stat])) / boxes.length;
}

// Jordan (99) and Fizer (66), everyone in a natural slot.
const SPREAD_FIVE = ["Rajon Rondo", "Michael Jordan", "Elgin Baylor", "Marcus Fizer", "Bill Russell"];

// ── Happy ────────────────────────────────────────────────────────────

test("a simulated series' box scores match each final: points, rebounds, assists and quarters add up", () => {
  const user = namedRoster(...NO_CHEM);
  const cpu = namedRoster(...OPPONENT);
  const series = withSeed("box-1", () => simulateSeries(user, cpu, "hall-of-fame"));
  const boxes = seriesBoxScores(series.games, standardTeam(user), standardTeam(cpu));
  assert.equal(boxes.length, series.games.length);
  boxes.forEach((b, i) => {
    assert.equal(b.game, series.games[i].game);
    assertAddsUp(b.user, series.games[i].userScore, user, true);
    assertAddsUp(b.cpu, series.games[i].cpuScore, cpu, true);
    assert.deepEqual(
      b.user.lines.map((l) => l.slot),
      [...ROSTER_POSITIONS],
    );
  });
});

test("box scores add up over 150 different finals", () => {
  const user = namedRoster(...NO_CHEM);
  const cpu = namedRoster(...OPPONENT);
  const games = manyGames(150);
  seriesBoxScores(games, standardTeam(user), standardTeam(cpu)).forEach((b, i) => {
    assertAddsUp(b.user, games[i].userScore, user, true);
    assertAddsUp(b.cpu, games[i].cpuScore, cpu, true);
  });
});

test("the same game always produces the same box score", () => {
  const games = manyGames(7);
  const make = () =>
    seriesBoxScores(games, standardTeam(namedRoster(...NO_CHEM)), standardTeam(namedRoster(...OPPONENT)));
  assert.deepEqual(make(), make());
});

test("the same team score in a different final (only the opponent's score changed) is split differently", () => {
  const user = standardTeam(namedRoster(...NO_CHEM));
  const cpu = standardTeam(namedRoster(...OPPONENT));
  const games = manyGames(7);
  const a = seriesBoxScores(games, user, cpu);
  const b = seriesBoxScores(
    games.map((g) => ({ ...g, cpuScore: g.cpuScore + 1 })),
    user,
    cpu,
  );
  assert.notDeepEqual(
    a.map((x) => x.user.lines.map((l) => l.pts)),
    b.map((x) => x.user.lines.map((l) => l.pts)),
  );
});

test("a better player scores more on average than weaker teammates", () => {
  const boxes = seriesBoxScores(
    manyGames(200),
    standardTeam(namedRoster(...SPREAD_FIVE)),
    standardTeam(namedRoster(...OPPONENT)),
  );
  assert.ok(average(boxes, "Michael Jordan", "pts") > 2 * average(boxes, "Marcus Fizer", "pts"));
  assert.ok(average(boxes, "Michael Jordan", "pts") > average(boxes, "Rajon Rondo", "pts"));
});

test("centers collect more rebounds and point guards more assists", () => {
  const boxes = seriesBoxScores(
    manyGames(200),
    standardTeam(namedRoster(...SPREAD_FIVE)),
    standardTeam(namedRoster(...OPPONENT)),
  );
  assert.ok(average(boxes, "Bill Russell", "reb") > 1.5 * average(boxes, "Rajon Rondo", "reb"));
  assert.ok(average(boxes, "Rajon Rondo", "ast") > 1.5 * average(boxes, "Bill Russell", "ast"));
});

test("Blacktop box scores have no quarters and under half the rebounds and assists of a full game", () => {
  const user = namedRoster("Stephen Curry", "Kevin Durant", "Hakeem Olajuwon");
  const cpu = namedRoster("Isiah Thomas", "Dominique Wilkins", "Joel Embiid");
  const team = (r: Roster): BoxTeam => ({ roster: r, slotLabels: BLACKTOP_POSITIONS });
  const games = Array.from({ length: 50 }, (_, i) => ({ game: 1, userScore: 21, cpuScore: 10 + (i % 11) }));
  const blacktop = seriesBoxScores(games, team(user), team(cpu), { quarters: false, scale: "blacktop" });
  const full = seriesBoxScores(games, team(user), team(cpu));
  blacktop.forEach((b, i) => assertAddsUp(b.user, games[i].userScore, user, false));
  const avg = (bs: GameBox[], k: "reb" | "ast") => sum(bs.map((b) => b.user[k])) / bs.length;
  assert.ok(2 * avg(blacktop, "reb") < avg(full, "reb"), "under half the rebounds");
  assert.ok(2 * avg(blacktop, "ast") < avg(full, "ast"), "under half the assists");
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a player out of position scores less than the same player in his natural slot", () => {
  const games = manyGames(200);
  const cpu = standardTeam(namedRoster(...OPPONENT));
  const natural = seriesBoxScores(games, standardTeam(namedRoster(...SPREAD_FIVE)), cpu);
  // Russell (C) and Rondo (PG) swap ends of the floor.
  const swapped = seriesBoxScores(
    games,
    standardTeam(namedRoster("Bill Russell", "Michael Jordan", "Elgin Baylor", "Marcus Fizer", "Rajon Rondo")),
    cpu,
  );
  assert.ok(average(natural, "Bill Russell", "pts") > average(swapped, "Bill Russell", "pts") + 1);
});

// ── Invalid input ────────────────────────────────────────────────────

test("empty roster slots get no line, and the others still add up to the score", () => {
  const user = namedRoster("Stephen Curry", null, "Kevin Durant", null, "Hakeem Olajuwon");
  const [b] = seriesBoxScores(
    [{ game: 1, userScore: 101, cpuScore: 99 }],
    standardTeam(user),
    standardTeam(namedRoster(...OPPONENT)),
  );
  assertAddsUp(b.user, 101, user, true);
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

test("a score of zero gives every player zero points and four scoreless quarters", () => {
  const user = namedRoster(...NO_CHEM);
  const [b] = seriesBoxScores(
    [{ game: 1, userScore: 0, cpuScore: 80 }],
    standardTeam(user),
    standardTeam(namedRoster(...OPPONENT)),
  );
  assertAddsUp(b.user, 0, user, true);
  assert.deepEqual(b.user.quarters, [0, 0, 0, 0]);
});
