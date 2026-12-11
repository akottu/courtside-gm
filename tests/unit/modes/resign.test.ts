/**
 * Action: resigning a game against the CPU during the draft (resignedGame, src/domain/modes/resign.ts):
 * the record saved for it is a loss, marked resigned, with what each side had drafted, no series played,
 * and a sweep for a result, winner first (4-0; a Blacktop game 1-0).
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { createModeDraft, type DraftState } from "@/domain/draft/draft";
import { resignedGame } from "@/domain/modes/resign";
import { drawPool } from "@/domain/players/pools";
import type { Player, RosterEntry } from "@/domain/types";

const fresh = (): DraftState =>
  createModeDraft({ category: "modern-day", pool: drawPool("modern-day"), difficulty: "starter" });
const entry = (p: Player, paid: number): RosterEntry => ({ player: p, paid, userBid: paid, cpuBid: 0 });

/** Two players drafted to you (slots 0 and 3) and one to the CPU (slot 1). */
function partway(): DraftState {
  const d = fresh();
  const [a, b, c] = d.pool;
  const userRoster = [...d.userRoster];
  const cpuRoster = [...d.cpuRoster];
  userRoster[0] = entry(a, 5);
  userRoster[3] = entry(b, 3);
  cpuRoster[1] = entry(c, 7);
  return { ...d, userRoster, cpuRoster };
}

// ── Happy ────────────────────────────────────────────────────────────

test("a resigned draft is saved as a swept loss with each side's players so far, in their spots", () => {
  const d = partway();
  const g = resignedGame(d, "cpu");
  assert.deepEqual(
    g.userRoster.map((s) => [s.player_id, s.position_assigned, s.bid_amount]),
    [
      [d.userRoster[0]!.player.id, "PG", 5],
      [d.userRoster[3]!.player.id, "PF", 3],
    ],
  );
  assert.deepEqual(
    g.cpuRoster.map((s) => s.player_id),
    [d.cpuRoster[1]!.player.id],
  );
  assert.deepEqual([g.seriesResult, g.userWon, g.resigned, g.seriesLog], ["4-0", false, true, []]);
});

test("each side's rating is the average of the players it has", () => {
  const d = partway();
  const g = resignedGame(d, "cpu");
  const mine = (d.userRoster[0]!.player.rating + d.userRoster[3]!.player.rating) / 2;
  assert.equal(g.userAvgRating, Math.round(mine * 100) / 100);
  assert.equal(g.cpuAvgRating, d.cpuRoster[1]!.player.rating);
});

test("Blacktop, one game to 21, is lost 1-0 (winner first)", () => {
  assert.equal(resignedGame(partway(), "blacktop").seriesResult, "1-0");
});

// ── Sad ──────────────────────────────────────────────────────────────

test("resigned before anyone was drafted: empty rosters, rated 0", () => {
  const g = resignedGame(fresh(), "deficit");
  assert.deepEqual([g.userRoster, g.cpuRoster, g.userAvgRating, g.cpuAvgRating], [[], [], 0, 0]);
});

// Invalid input n/a: it takes a draft the page is playing, which always has both rosters.
