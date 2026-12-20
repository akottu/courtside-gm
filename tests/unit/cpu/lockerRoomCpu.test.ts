// Locker Room against the CPU and head to head: the draft carries the mode, the CPU plays it (its look-ahead
// scores Locker Room's bonuses), stronger levels beat weaker ones, and the series counts each side's bonuses.
import assert from "node:assert/strict";
import { test } from "node:test";
import { cpuModeOf } from "@/domain/cpu/cpuBrain";
import { matchup } from "@/domain/cpu/cpuArena";
import { createMatchDraft, simulateMatchSeries } from "@/domain/modes/modes";
import { LOCKER, lockerRoomAdjust } from "@/domain/modes/lockerRoom";
import { simulateSeries } from "@/domain/simulation/simulation";
import { withSeed } from "@/domain/rng";
import { DEFAULT_POOL } from "@/domain/types";
import { madeUpPlayer, rosterOf } from "../../helpers/draft";

// ── Happy ───────────────────────────────────────────────────────────

test("a Locker Room match is the standard draft marked Locker Room, so its CPU plays Locker Room", () => {
  const d = withSeed("lr-match", () => createMatchDraft("locker-room", DEFAULT_POOL));
  assert.equal(d.lockerRoom, true);
  assert.equal(d.pool.length, 10);
  assert.equal(cpuModeOf(d), "locker-room");
});

test("the series plays each side's Locker Room adjustment", () => {
  const base = withSeed("lr-series", () => createMatchDraft("locker-room", DEFAULT_POOL));
  // A duo (Jordan & Pippen's ids) on the host's side, nothing on the guest's.
  const host = rosterOf(["PG", "SG", "SF", "PF", "C"].map((pos) => madeUpPlayer(80, [pos])));
  host[0] = { ...host[0]!, player: { ...host[0]!.player, id: 1 } };
  host[1] = { ...host[1]!, player: { ...host[1]!.player, id: 28 } };
  const guest = rosterOf(["PG", "SG", "SF", "PF", "C"].map((pos) => madeUpPlayer(80, [pos])));
  const done = { ...base, userRoster: host, cpuRoster: guest, phase: "done" as const };
  const adjust = lockerRoomAdjust(done);
  // Both fives are a true five and an era squad; the duo is the difference.
  assert.ok(Math.abs(adjust.user - adjust.cpu - LOCKER.DUO) < 1e-9);
  const series = withSeed("lr-sim", () => simulateMatchSeries("locker-room", done));
  const expected = withSeed("lr-sim", () => simulateSeries(host, guest, done.category, "pvp", { adjust }));
  assert.deepEqual(series, expected);
});

test("stronger levels beat weaker ones over many drafts (Legend over Rookie)", () => {
  const p = matchup("locker-room", "legend", "rookie", 20, "lr-arena");
  assert.ok(p > 0.7, `Legend's chance against a Rookie: ${p.toFixed(2)}`);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("any other mode's draft isn't marked Locker Room", () => {
  const d = withSeed("lr-std", () => createMatchDraft("standard", DEFAULT_POOL));
  assert.equal(d.lockerRoom, undefined);
});

// Invalid input doesn't apply: the mode id is typed, and the rosters come from the draft.
