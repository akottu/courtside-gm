import { test } from "node:test";
import assert from "node:assert/strict";
import { currentChallenge, previousChallenge } from "@/domain/progression/weeklyChallenge";

const at = (iso: string) => currentChallenge(new Date(iso));

test("this week's challenge (W45) is untouched and runs until Sun Nov 8, 12:00 AM EST", () => {
  const w = at("2026-11-05T22:00:00Z");
  assert.equal(w.week, "2026-W45");
  assert.equal(w.startsAt.toISOString(), "2026-11-02T05:00:00.000Z");
  assert.equal(w.endsAt.toISOString(), "2026-11-08T05:00:00.000Z");
  assert.equal(at("2026-11-08T04:59:59Z").week, "2026-W45");
});

test("from Nov 8, weeks run Sunday 12:00 AM to Sunday 12:00 AM Eastern, following daylight saving", () => {
  const w46 = at("2026-11-08T05:00:00Z");
  assert.equal(w46.week, "2026-W46");
  assert.equal(w46.endsAt.toISOString(), "2026-11-15T05:00:00.000Z");
  assert.notEqual(w46.category, at("2026-11-05T22:00:00Z").category, "game type rotates");
  // Summer (EDT): midnight is 04:00 UTC.
  const summer = at("2027-07-14T12:00:00Z");
  assert.equal(summer.startsAt.toISOString(), "2027-07-11T04:00:00.000Z");
  assert.equal(summer.endsAt.toISOString(), "2027-07-18T04:00:00.000Z");
  // Clocks spring forward at 2 AM on Sun Mar 14, 2027, so that midnight is
  // still EST; the week it starts ends at an EDT midnight.
  const spring = at("2027-03-17T12:00:00Z");
  assert.equal(spring.startsAt.toISOString(), "2027-03-14T05:00:00.000Z");
  assert.equal(spring.endsAt.toISOString(), "2027-03-21T04:00:00.000Z");
  // Saturday 11:59 PM Eastern is still the old week.
  assert.equal(at("2026-11-15T04:59:00Z").week, "2026-W46");
});

test("weeks are back to back with unique ids for two years", () => {
  let t = Date.parse("2026-11-02T06:00:00Z");
  const ids = new Set<string>();
  let prev = currentChallenge(new Date(t));
  ids.add(prev.week);
  for (let i = 0; i < 104; i++) {
    const next = currentChallenge(new Date(prev.endsAt.getTime()));
    assert.equal(next.startsAt.getTime(), prev.endsAt.getTime(), `gap after ${prev.week}`);
    assert.ok(!ids.has(next.week), `repeated id ${next.week}`);
    assert.equal(previousChallenge(new Date(next.startsAt.getTime() + 3_600_000)).week, prev.week);
    ids.add(next.week);
    prev = next;
  }
});

import playersData from "@/content/players.json";
import { challengeSeed } from "@/domain/progression/weeklyChallenge";
import { withSeed } from "@/domain/rng";
import { simulateSeries } from "@/domain/simulation/simulation";
import type { Player, Roster } from "@/domain/types";

test("in a weekly challenge, the same two lineups always play the exact same series", () => {
  const P = playersData as Player[];
  const roster = (ids: number[]): Roster => ids.map((i) => ({ player: P[i], paid: 0, userBid: 0, cpuBid: 0 }));
  const you = roster([0, 1, 2, 3, 4]);
  const cpu = roster([10, 11, 12, 13, 14]);
  const first = withSeed(challengeSeed("2026-W45"), () => {
    const first = JSON.stringify(simulateSeries(you, cpu));
    // Other series in between (another try, a bracket) must not shift it.
    simulateSeries(roster([20, 21, 22, 23, 24]), roster([30, 31, 32, 33, 34]));
    assert.equal(JSON.stringify(simulateSeries(you, cpu)), first);
    // A fresh session (another player's device) gets it too.
    return first;
  });
  withSeed(challengeSeed("2026-W45"), () => {
    assert.equal(JSON.stringify(simulateSeries(you, cpu)), first);
  });
});
