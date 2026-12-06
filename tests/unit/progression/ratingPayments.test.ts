// The hourly rating pay (ratingPayments): who the cron pays for this hour, across every mode's board,
// with a ledger ref that makes it one payment per person, mode and hour. Gauntlet and Playoff Run are
// paid by their own boards (streaks and titles, src/domain/progression/modeBoards), passed in ranked.
import { test } from "node:test";
import assert from "node:assert/strict";
import { GAUNTLET_STREAK_BOARD, PLAYOFF_RUNS_BOARD } from "@/domain/progression/modeBoards";
import { RATING_HOURLY, RATING_PAY_PLACES, ratingPayments } from "@/domain/progression/ratingPay";
import { standing } from "../../helpers/progression";

const NOW = new Date("2026-12-01T06:40:00Z");
const RECENT = "2026-11-30T20:00:00Z";

// ── Happy ────────────────────────────────────────────────────────────

test("each mode's board is paid by place, one payment per person and mode, with a mode@hour ref", () => {
  const rows = [
    standing("standard", 1500, RECENT, 10, "a"),
    standing("blacktop", 1300, RECENT, 10, "a"),
    standing("blacktop", 1400, RECENT, 10, "b"),
  ];
  assert.deepEqual(
    ratingPayments(rows, NOW).map((p) => [p.userId, p.format, p.place, p.amount, p.ref]),
    [
      ["a", "standard", 1, RATING_HOURLY.standard[0], "standard@2026-12-01T06"],
      ["b", "blacktop", 1, RATING_HOURLY.other[0], "blacktop@2026-12-01T06"],
      ["a", "blacktop", 2, RATING_HOURLY.other[1], "blacktop@2026-12-01T06"],
    ],
  );
});

test("any time within the same UTC hour gives the same refs (so a second run pays nobody twice)", () => {
  const rows = [standing("standard", 1500, RECENT, 10, "a")];
  const refs = (iso: string) => ratingPayments(rows, new Date(iso)).map((p) => p.ref);
  assert.deepEqual(refs("2026-12-01T06:00:00Z"), refs("2026-12-01T06:59:59.999Z"));
});

test("the Gauntlet streak and Playoff Run title boards are paid by place, each with its own board@hour ref", () => {
  const pay = ratingPayments([], NOW, [
    { board: GAUNTLET_STREAK_BOARD, userIds: ["a", "b"] },
    { board: PLAYOFF_RUNS_BOARD, userIds: ["y"] },
  ]);
  assert.deepEqual(
    pay.map((p) => [p.userId, p.format, p.place, p.amount, p.ref]),
    [
      ["a", "gauntlet-streak", 1, RATING_HOURLY.other[0], "gauntlet-streak@2026-12-01T06"],
      ["b", "gauntlet-streak", 2, RATING_HOURLY.other[1], "gauntlet-streak@2026-12-01T06"],
      ["y", "playoff-runs", 1, RATING_HOURLY.other[0], "playoff-runs@2026-12-01T06"],
    ],
  );
});

test(`a ranked board longer than ${RATING_PAY_PLACES} pays only its top ${RATING_PAY_PLACES}`, () => {
  const ids = Array.from({ length: RATING_PAY_PLACES + 3 }, (_, i) => `gm${i}`);
  const pay = ratingPayments([], NOW, [{ board: GAUNTLET_STREAK_BOARD, userIds: ids }]);
  assert.deepEqual(
    pay.map((p) => p.userId),
    ids.slice(0, RATING_PAY_PLACES),
  );
});

// ── Sad ──────────────────────────────────────────────────────────────

test("the next hour gets new refs, so it is paid again", () => {
  const rows = [standing("standard", 1500, RECENT, 10, "a")];
  const [ref6] = ratingPayments(rows, new Date("2026-12-01T06:59:59Z")).map((p) => p.ref);
  const [ref7] = ratingPayments(rows, new Date("2026-12-01T07:00:00Z")).map((p) => p.ref);
  assert.notEqual(ref6, ref7);
});

test("with nobody qualified on any board, nobody is paid", () => {
  assert.deepEqual(ratingPayments([standing("standard", 2500, RECENT, 1)], NOW), []);
  assert.deepEqual(ratingPayments([], NOW), []);
});

test("a Playoff Run rating isn't paid: the run's title board is what pays, so nobody is paid twice for it", () => {
  assert.deepEqual(ratingPayments([standing("playoff-run", 2500, RECENT, 10, "a")], NOW), []);
});

test("the solo Gauntlet's rating isn't paid (its board is the best streak, paid as gauntlet-streak)", () => {
  assert.deepEqual(ratingPayments([standing("solo-gauntlet", 2500, RECENT, 10, "a")], NOW), []);
});

test("a puzzle's board is paid like any other mode's", () => {
  assert.equal(ratingPayments([standing("perfect-team", 2500, RECENT, 10, "a")], NOW).length, 1);
});

// ── Invalid input ────────────────────────────────────────────────────

test("rows for a mode that has no rating board are not paid", () => {
  assert.deepEqual(ratingPayments([standing("not-a-mode", 2500, RECENT)], NOW), []);
});

test("an invalid time is refused with a RangeError rather than paying under a made-up hour", () => {
  assert.throws(() => ratingPayments([standing("standard", 1500, RECENT)], new Date("nope")), RangeError);
});

test("a ranked board that isn't one of the paid boards pays nobody", () => {
  assert.deepEqual(ratingPayments([], NOW, [{ board: "made-up", userIds: ["z"] }]), []);
});
