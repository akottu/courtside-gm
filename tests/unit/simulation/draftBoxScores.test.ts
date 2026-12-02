/** draftBoxScores: box scores straight from a finished draft, using its mode's labels, penalties and minutes. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { getDraftRules } from "@/domain/draft/draftRules";
import { BLACKTOP_POSITIONS } from "@/domain/modes/blacktop";
import { GM_POSITIONS } from "@/domain/modes/fullGm";
import { withSeed } from "@/domain/rng";
import { draftBoxScores } from "@/domain/simulation/draftBoxScores";
import { SERIES_GAMES, simulateSeries } from "@/domain/simulation/simulation";
import type { Roster } from "@/domain/types";
import { NO_CHEM, OPPONENT, namedRoster, realPlayers, rosterOf, sum } from "../../helpers/draft";

const pointsOf = (lines: { pts: number }[]) => sum(lines.map((l) => l.pts));

test("a standard draft gets one box score per game, matching each final, with the standard slot labels", () => {
  const user = namedRoster(...NO_CHEM);
  const cpu = namedRoster(...OPPONENT);
  const series = withSeed("dbox", () => simulateSeries(user, cpu));
  const boxes = draftBoxScores({ userRoster: user, cpuRoster: cpu }, series.games);
  assert.equal(boxes.length, series.games.length);
  boxes.forEach((b, i) => {
    assert.equal(b.game, series.games[i].game);
    assert.equal(pointsOf(b.user.lines), series.games[i].userScore);
    assert.equal(pointsOf(b.cpu.lines), series.games[i].cpuScore);
    assert.equal(b.user.quarters?.length, 4);
  });
  assert.deepEqual(
    boxes[0].user.lines.map((l) => l.slot),
    [...getDraftRules("standard").slotLabels],
  );
});

test("custom slot labels replace the mode's own", () => {
  const user = namedRoster(...NO_CHEM);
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

test("a Blacktop draft gets box scores without quarters, labelled Guard, Wing, Big", () => {
  const user = namedRoster("Stephen Curry", "Kevin Durant", "Hakeem Olajuwon");
  const cpu = namedRoster("Isiah Thomas", "Dominique Wilkins", "Joel Embiid");
  const [b] = draftBoxScores({ userRoster: user, cpuRoster: cpu, rules: "blacktop" }, [
    { game: 1, userScore: 21, cpuScore: 17 },
  ]);
  assert.equal(b.user.quarters, null);
  assert.equal(b.cpu.quarters, null);
  assert.equal(pointsOf(b.user.lines), 21);
  assert.deepEqual(
    b.user.lines.map((l) => l.slot),
    [...BLACKTOP_POSITIONS],
  );
});

test("a Blacktop draft's team rebounds stay at Blacktop scale (13 or fewer a game)", () => {
  const user = namedRoster("Stephen Curry", "Kevin Durant", "Hakeem Olajuwon");
  const cpu = namedRoster("Isiah Thomas", "Dominique Wilkins", "Joel Embiid");
  const games = Array.from({ length: 60 }, (_, i) => ({ game: 1, userScore: 21, cpuScore: 8 + (i % 13) }));
  for (const b of draftBoxScores({ userRoster: user, cpuRoster: cpu, rules: "blacktop" }, games)) {
    assert.ok(b.user.reb <= 13 && b.cpu.reb <= 13, `${b.user.reb} / ${b.cpu.reb}`);
  }
});

test("a player out of position in a draft scores less than in his natural slot", () => {
  const games = Array.from({ length: 200 }, (_, i) => ({
    game: (i % SERIES_GAMES) + 1,
    userScore: 95 + (i % 31),
    cpuScore: 96 + ((i * 7) % 29),
  }));
  const cpu = namedRoster(...OPPONENT);
  const russellPoints = (user: Roster) =>
    sum(
      draftBoxScores({ userRoster: user, cpuRoster: cpu }, games).map(
        (b) => b.user.lines.find((l) => l.name === "Bill Russell")!.pts,
      ),
    ) / games.length;
  const natural = russellPoints(
    namedRoster("Rajon Rondo", "Michael Jordan", "Elgin Baylor", "Marcus Fizer", "Bill Russell"),
  );
  // Russell (C) at point guard, Rondo (PG) at center.
  const swapped = russellPoints(
    namedRoster("Bill Russell", "Michael Jordan", "Elgin Baylor", "Marcus Fizer", "Rajon Rondo"),
  );
  assert.ok(natural > swapped + 1, `natural ${natural} vs out of position ${swapped}`);
});

test("a Full GM draft gives the starters more minutes, so the starting five outscore the 13th man threefold", () => {
  const user: Roster = rosterOf(realPlayers(13));
  const cpu: Roster = rosterOf(realPlayers(13, 13));
  const games = Array.from({ length: 100 }, (_, i) => ({
    game: (i % SERIES_GAMES) + 1,
    userScore: 95 + (i % 31),
    cpuScore: 96 + ((i * 7) % 29),
  }));
  const boxes = draftBoxScores({ userRoster: user, cpuRoster: cpu, rules: "full-gm" }, games);
  boxes.forEach((b, i) => assert.equal(pointsOf(b.user.lines), games[i].userScore));
  assert.deepEqual(
    boxes[0].user.lines.map((l) => l.slot),
    [...GM_POSITIONS],
  );
  const avgSlot = (slot: string) =>
    sum(boxes.map((b) => b.user.lines.find((l) => l.slot === slot)!.pts)) / boxes.length;
  const starterAvg = sum(["PG", "SG", "SF", "PF", "C"].map(avgSlot)) / 5;
  assert.ok(starterAvg > 3 * avgSlot("13th"), `starters ${starterAvg} vs 13th ${avgSlot("13th")}`);
});

test("a draft with an empty roster shows the score with no player lines", () => {
  const empty: Roster = [null, null, null, null, null];
  const [b] = draftBoxScores({ userRoster: empty, cpuRoster: namedRoster(...OPPONENT) }, [
    { game: 1, userScore: 88, cpuScore: 99 },
  ]);
  assert.deepEqual(b.user.lines, []);
  assert.equal(b.user.pts, 88);
});

test("no games give no box scores", () => {
  assert.deepEqual(
    draftBoxScores({ userRoster: namedRoster(...NO_CHEM), cpuRoster: namedRoster(...OPPONENT) }, []),
    [],
  );
});
