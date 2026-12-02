// Playing a weekly challenge series: under the week's seed (challengeSeed), the same two lineups always
// play the exact same series, on any device and however many series were played before.
import { test } from "node:test";
import assert from "node:assert/strict";
import { challengeSeed } from "@/domain/progression/weeklyChallenge";
import { withSeed } from "@/domain/rng";
import { simulateSeries } from "@/domain/simulation/simulation";
import type { Roster } from "@/domain/types";
import { PLAYERS } from "../../helpers/progression";

const roster = (from: number): Roster =>
  PLAYERS.slice(from, from + 5).map((player) => ({ player, paid: 0, userBid: 0, cpuBid: 0 }));
const YOU = roster(0);
const CPU = roster(10);
const play = () => JSON.stringify(simulateSeries(YOU, CPU));

test("the same lineups under the same week's seed play the same series in a fresh session", () => {
  const first = withSeed(challengeSeed("2026-W45"), play);
  assert.equal(withSeed(challengeSeed("2026-W45"), play), first);
});

test("other series simulated in between (another try, a bracket) don't change the next series", () => {
  const replayed = withSeed(challengeSeed("2026-W45"), () => {
    const first = play();
    simulateSeries(roster(20), roster(30));
    return [first, play()];
  });
  assert.equal(replayed[1], replayed[0]);
});

test("the same lineups in a different week play a different series", () => {
  // Over several weeks, so a chance repeat of one series can't fail this.
  const w45 = withSeed(challengeSeed("2026-W45"), play);
  const others = ["2026-W46", "2026-W47", "2026-W48", "2026-W49"].map((w) => withSeed(challengeSeed(w), play));
  assert.ok(others.some((s) => s !== w45));
});

// Invalid input doesn't apply: the week id comes from currentChallenge on the server, never a request.
