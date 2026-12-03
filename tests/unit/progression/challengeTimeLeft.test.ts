/**
 * Action: how long the weekly challenge has left, as the WeeklyChallenge card
 * and the daily email show it (timeLeft): "2d 4h left", "5h left", "40m left",
 * rounded down.
 *
 * Invalid input: none, `endsAt` is always currentChallenge's end and `now` the
 * clock (no request or stored value reaches it).
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { timeLeft } from "@/domain/progression/weeklyChallenge";
import { atClock } from "../../helpers/progression";

const END = new Date("2026-12-06T05:00:00Z"); // Sun Dec 6, 12:00 AM EST
const before = (ms: number) => new Date(END.getTime() - ms);
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

// ── Happy path ────────────────────────────────────────────────────────────────

test("two days and four hours away reads '2d 4h left'", () => {
  assert.equal(timeLeft(END, before(2 * DAY + 4 * HOUR + 30 * MIN)), "2d 4h left");
});

test("exactly a day away reads '1d 0h left'", () => {
  assert.equal(timeLeft(END, before(DAY)), "1d 0h left");
});

test("under a day away shows hours only", () => {
  assert.equal(timeLeft(END, before(DAY - 1)), "23h left");
  assert.equal(timeLeft(END, before(5 * HOUR + 59 * MIN)), "5h left");
});

test("under an hour away shows minutes only", () => {
  assert.equal(timeLeft(END, before(HOUR - 1)), "59m left");
  assert.equal(timeLeft(END, before(40 * MIN + 59_999)), "40m left");
});

test("with no `now` it counts from the clock", () => {
  assert.equal(
    atClock("2026-12-05T23:00:00Z", () => timeLeft(END)),
    "6h left",
  );
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("under a minute left, the end itself, and past the end all read '0m left'", () => {
  assert.equal(timeLeft(END, before(59_999)), "0m left");
  assert.equal(timeLeft(END, END), "0m left");
  assert.equal(timeLeft(END, new Date(END.getTime() + 90 * MIN)), "0m left");
  assert.equal(timeLeft(END, new Date(END.getTime() + 3 * DAY)), "0m left");
});
