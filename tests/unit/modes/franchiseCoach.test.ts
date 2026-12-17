// Franchise of the Month's head coach (src/domain/modes/franchiseCoach.ts and planCoach in franchise.ts):
// his style lifts part of the seated roster by coachBoost(rating), hiring one is refused unless it makes the
// team better, and the board lists each coach once a month.
import { test } from "node:test";
import assert from "node:assert/strict";
import { planCoach, rosterScore, fairPrice } from "@/domain/modes/franchise";
import {
  allCoaches,
  coachBoost,
  coachById,
  coachLift,
  coachOpeningPrice,
  coachSeats,
  coachView,
  liftedSeats,
  liftsShort,
  pickLotCoach,
  type Coach,
} from "@/domain/modes/franchiseCoach";
import { seatGm } from "@/domain/modes/fullGm";
import { coachChemistry } from "@/domain/draft/chemistry";
import { getPool } from "@/domain/players/pools";
import { DEFAULT_POOL, type Player } from "@/domain/types";

const coach = (style: Coach["style"], rating = 90): Coach => ({
  id: `t-${style}`,
  name: "Test",
  rating,
  style,
  team: "Bulls",
});
/** 13 real players, seated as Full GM seats them. */
const PLAYERS = getPool(DEFAULT_POOL)
  .slice(0, 13)
  .map((e) => e as unknown as Player);
const SEATED = seatGm(PLAYERS);

// ── Happy ────────────────────────────────────────────────────────────

test("a coach lifts each player his style reaches by +1 at 70, up to +3.9 at 99", () => {
  assert.deepEqual([coachBoost(70), coachBoost(85), coachBoost(99)], [1, 2.5, 3.9]);
});

test("each style lifts its part of the roster: guards, wings, bigs, the bench, the Star, all five starters", () => {
  assert.deepEqual(liftedSeats("pace", SEATED), [0, 1]);
  assert.deepEqual(liftedSeats("triangle", SEATED), [1, 2]);
  assert.deepEqual(liftedSeats("defense", SEATED), [3, 4]);
  assert.deepEqual(liftedSeats("development", SEATED), [5, 6, 7, 8, 9, 10, 11, 12]);
  assert.deepEqual(liftedSeats("motion", SEATED), [0, 1, 2, 3, 4]);
  assert.equal(liftedSeats("star", SEATED).length, 1);
});

test("only the seats his style reaches change, by the boost (half for Motion)", () => {
  const lifted = coachSeats(SEATED, coach("defense", 90));
  lifted.forEach((e, i) =>
    assert.equal(e!.player.rating, Math.round((SEATED[i]!.player.rating + (i === 3 || i === 4 ? 3 : 0)) * 10) / 10),
  );
  const motion = coachSeats(SEATED, coach("motion", 90));
  assert.equal(motion[0]!.player.rating, Math.round((SEATED[0]!.player.rating + 1.5) * 10) / 10);
  assert.equal(motion[5]!.player.rating, SEATED[5]!.player.rating);
});

test("any coach makes a roster score higher, and a better one of the same style higher still", () => {
  const none = rosterScore(PLAYERS);
  const good = rosterScore(PLAYERS, undefined, coach("triangle", 80));
  const great = rosterScore(PLAYERS, undefined, coach("triangle", 99));
  assert.ok(none < good && good < great, `${none} < ${good} < ${great}`);
});

test("a coach from one of the players' teams also adds chemistry: the roster scores higher than with the same coach from elsewhere", () => {
  const team = PLAYERS[0].teams[0];
  const elsewhere = { ...coach("development"), team: "No Such Team" };
  const theirs = { ...coach("development"), team };
  assert.ok(
    rosterScore(PLAYERS, "2026-12", theirs) > rosterScore(PLAYERS, "2026-12", elsewhere),
    `${rosterScore(PLAYERS, "2026-12", theirs)} vs ${rosterScore(PLAYERS, "2026-12", elsewhere)}`,
  );
});

test("a coach has chemistry like a player: with two of his team's players he's +3, and lifts as if rated 3 higher", () => {
  const pistons = { teams: ["Pistons"] };
  const larry = { ...coach("defense", 85), team: "Pistons" };
  const roster = [pistons, pistons, { teams: ["Lakers"] }];
  assert.equal(coachChemistry(roster, "Pistons"), 3);
  assert.equal(coachLift(larry, roster), coachBoost(88));
  const v = coachView(larry, 7, roster);
  assert.deepEqual([v.chemistry, v.boost], [3, coachBoost(88)]);
  // On the seated roster: his bigs get the bigger lift.
  const ours = { ...larry, team: "Test Team" };
  const seated = seatGm(PLAYERS.map((p, i) => (i < 2 ? { ...p, teams: ["Test Team"] } : p)));
  const lifted = coachSeats(seated, ours);
  assert.equal(lifted[3]!.player.rating, Math.round((seated[3]!.player.rating + coachBoost(88)) * 10) / 10);
});

test("hiring a better coach is a plan; hiring the same one, or a worse one, isn't", () => {
  const best = coachById("phil-jackson")!;
  const weak = coachById("hubie-brown")!;
  const hire = planCoach(PLAYERS, null, best);
  assert.ok(hire && hire.after > hire.before);
  assert.ok(planCoach(PLAYERS, weak, best));
  assert.equal(planCoach(PLAYERS, best, best), null);
  assert.equal(planCoach(PLAYERS, best, weak), null);
});

test("the board lists a coach not yet listed this month while there is one", () => {
  const all = new Set(allCoaches().map((c) => c.id));
  const left = allCoaches()[3];
  all.delete(left.id);
  assert.equal(pickLotCoach(all, () => 0.5, new Set())?.id, left.id);
});

test("once every coach has been listed, the board lists again one nobody hired", () => {
  const all = new Set(allCoaches().map((c) => c.id));
  const unhired = allCoaches()[5];
  const hired = new Set(all);
  hired.delete(unhired.id);
  assert.equal(pickLotCoach(all, () => 0.5, hired)?.id, unhired.id);
});

test("with every coach hired this month, there's no coach to list", () => {
  const all = new Set(allCoaches().map((c) => c.id));
  assert.equal(
    pickLotCoach(all, () => 0.5, all),
    null,
  );
  assert.equal(
    pickLotCoach(all, () => 0.5),
    null,
    "with no hired set, every listed coach counts as hired",
  );
});

test("a coach opens at what a player 8 points below him is worth, give or take a quarter", () => {
  const c = coachById("phil-jackson")!;
  const fair = fairPrice(c.rating - 8);
  assert.equal(
    coachOpeningPrice(c, fairPrice, () => 0),
    Math.max(1, Math.round(fair * 0.8)),
  );
  assert.equal(
    coachOpeningPrice(c, fairPrice, () => 0.999),
    Math.max(1, Math.round(fair * (0.8 + 0.999 * 0.45))),
  );
});

test("a coach's card says what he lifts and by how much", () => {
  const v = coachView(coachById("gregg-popovich")!, 7);
  assert.deepEqual([v.styleLabel, v.boost, v.paid], ["Motion", Math.round(coachBoost(98) * 0.5 * 10) / 10, 7]);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("each style's lift fits one short line: no 'your' on the side lifts, and no positions spelled out", () => {
  assert.deepEqual((["pace", "triangle", "defense", "development", "star", "motion"] as const).map(liftsShort), [
    "starting guards",
    "starting wings",
    "starting bigs",
    "the bench",
    "your Star",
    "all 5 starters",
  ]);
});

test("an unknown style has no short lift", () => {
  assert.equal(liftsShort("zone"), "");
});

test("a coach with none of his team's players has no chemistry; one of them makes a pair (+2)", () => {
  assert.equal(coachChemistry([{ teams: ["Lakers"] }], "Pistons"), 0);
  assert.equal(coachChemistry([{ teams: ["Pistons"] }], "Pistons"), 2);
  assert.equal(coachView(coach("pace", 85)).chemistry, 0, "on the board, with no roster: none");
});

test("a coach with no team has no chemistry", () => {
  assert.equal(coachChemistry([{ teams: ["Pistons"] }], undefined), 0);
});

test("no coach changes nothing", () => {
  assert.equal(coachSeats(SEATED, null), SEATED);
  assert.equal(rosterScore(PLAYERS, undefined, null), rosterScore(PLAYERS));
});

// ── Invalid ──────────────────────────────────────────────────────────

test("an unknown or missing coach id is no coach", () => {
  assert.deepEqual(
    [coachById("no-such-coach"), coachById(undefined), coachById(null), coachById("")],
    [null, null, null, null],
  );
});
