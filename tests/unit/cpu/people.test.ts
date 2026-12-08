// How people bid against the CPU, for the CPU to practise on
// (src/domain/cpu/people.ts): peopleBid plays people's usual habits;
// parseRecordedDraft and recordedBidder replay a real person's draft bid for bid;
// replayDraft (src/domain/cpu/cpuArena.ts) plays one against a CPU level.
import assert from "node:assert/strict";
import { test } from "node:test";
import { replayDraft } from "@/domain/cpu/cpuArena";
import { parseRecordedDraft, peopleBid, recordedBidder } from "@/domain/cpu/people";
import { createModeDraft, type DraftState } from "@/domain/draft/draft";
import { getPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";

const POOL = [...getPool("modern-day")].sort((a, b) => b.rating - a.rating);
/** Ten players, best first: the pool a draft deals. */
const TEN = [POOL[0], POOL[5], POOL[20], POOL[40], POOL[60], POOL[80], POOL[100], POOL[120], POOL[140], POOL[160]];

/** A fresh draft with `up` on the block, seen from the bidder's side ("cpu"). */
function upNow(up: number, patch: Partial<DraftState> = {}): DraftState {
  const s = createModeDraft({ category: "modern-day", difficulty: "starter", pool: TEN });
  return { ...s, currentPlayer: TEN[up], ...patch };
}

// ── Happy ───────────────────────────────────────────────────────────

test("people bid far more on the best player dealt than on the worst, and pass the worst far more", () => {
  let top = 0;
  let bottom = 0;
  let bottomPasses = 0;
  for (let k = 0; k < 200; k++) {
    const t = withSeed(`people:${k}`, () => peopleBid(upNow(0)));
    const b = withSeed(`people:${k}`, () => peopleBid(upNow(9)));
    top += t.passed ? 0 : t.amount;
    bottom += b.passed ? 0 : b.amount;
    if (b.passed) bottomPasses++;
  }
  assert.ok(top / 200 > 4 * (bottom / 200), `top ${top / 200} vs bottom ${bottom / 200}`);
  assert.ok(bottomPasses > 100, `${bottomPasses} passes on the worst player of 200`);
});

test("a recorded draft reads in order: first appearances set the order, each bid kept per appearance, free players skipped", () => {
  const ids = TEN.map((p) => p.id);
  const rec = parseRecordedDraft("modern-day", "starter", `${ids[0]}:7,${ids[1]}:p,${ids[0]}:3,${ids[2]}:a`);
  assert.deepEqual(rec.order, [ids[0], ids[1], ids[2]]);
  assert.deepEqual(rec.bids.get(ids[0]), [7, 3]);
  assert.deepEqual(rec.bids.get(ids[1]), ["pass"]);
  assert.equal(rec.bids.get(ids[2]), undefined);
});

test("the recorded bidder replays each bid in turn: the second time a player comes up, the second bid", () => {
  const id = TEN[0].id;
  const bidder = recordedBidder(parseRecordedDraft("modern-day", "", `${id}:7,${TEN[1].id}:p,${id}:3`));
  assert.deepEqual(bidder(upNow(0)), { passed: false, amount: 7 });
  assert.deepEqual(bidder(upNow(1)), { passed: true });
  assert.deepEqual(bidder(upNow(0)), { passed: false, amount: 3 });
});

test("a real draft replayed against a CPU level plays to the end, the same every time", () => {
  const seq = TEN.map((p, i) => `${p.id}:${i < 2 ? 8 : "p"}`).join(",");
  const rec = parseRecordedDraft("modern-day", "starter", seq);
  const a = replayDraft(rec, "starter", "replay-test");
  const b = replayDraft(rec, "starter", "replay-test");
  assert.equal(a?.phase, "done");
  assert.deepEqual(
    a?.history.map((h) => [h.player.id, h.winner, h.amountPaid]),
    b?.history.map((h) => [h.player.id, h.winner, h.amountPaid]),
  );
  // The person's $8 on the two best players stands in the replay.
  assert.equal(a?.history[0].userBid, 8);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("people never bid more than they have, and pass when their roster is full", () => {
  const broke = withSeed("people:broke", () => peopleBid(upNow(0, { cpuBudget: 2 })));
  assert.ok(!broke.passed && broke.amount <= 2);
  const full = withSeed("people:full", () =>
    peopleBid(upNow(0, { cpuRoster: TEN.slice(0, 5).map((player) => ({ player, paid: 1, userBid: 0, cpuBid: 1 })) })),
  );
  assert.deepEqual(full, { passed: true });
});

test("past the end of the record, the replayed person bids as people usually do; a recorded bid is cut to what they have", () => {
  const id = TEN[0].id;
  const bidder = recordedBidder(parseRecordedDraft("modern-day", "", `${id}:20`));
  assert.deepEqual(bidder(upNow(0, { cpuBudget: 6 })), { passed: false, amount: 6 });
  const next = withSeed("people:after", () => bidder(upNow(0)));
  const usual = withSeed("people:after", () => peopleBid(upNow(0)));
  assert.deepEqual(next, usual);
});

// ── Invalid input ───────────────────────────────────────────────────

test("a recorded draft with a player no longer in the pool can't be replayed", () => {
  const rec = parseRecordedDraft("modern-day", "", `${TEN[0].id}:5,99999999:3`);
  assert.equal(replayDraft(rec, "starter", "replay-missing"), null);
});
