// A sealed list in a head-to-head match (src/domain/pvp/pvpEngine.ts): the
// route checks it with validateList, then writes afterListPatch, which waits
// for both lists and then resolves the whole draft (resolveSealed).
import assert from "node:assert/strict";
import { test } from "node:test";
import { afterListPatch, finishWrites, MatchRuleError, sealedPool, validateList } from "@/domain/pvp/pvpEngine";
import { CATEGORIES } from "@/domain/players/categories";
import { STARTING_BUDGET } from "@/domain/types";
import { activeMatch, apply, GUEST, HOST, listOf, newMatch, sealedMatch, spentPlusLeft } from "../../helpers/pvp";

// ── Accepting a list (validateList) ───────────────────────────────

test("a list covering the whole pool is accepted and returned in pool order", () => {
  const m = sealedMatch("list-ok");
  const list = listOf(m, (_r, i) => (i % 3 ? i % 5 : "pass"));

  const { side, list: out } = validateList(m, GUEST, [...list].reverse());

  assert.equal(side, "cpu");
  assert.deepEqual(out, list);
});

test("a side that has already submitted can't submit again", () => {
  const m = { ...sealedMatch("list-twice"), host_bid_in: true };

  assert.throws(
    () =>
      validateList(
        m,
        HOST,
        listOf(m, () => 1),
      ),
    /already submitted/,
  );
});

test("someone who isn't in the match can't submit a list", () => {
  const m = sealedMatch("list-stranger");

  assert.throws(
    () =>
      validateList(
        m,
        "stranger",
        listOf(m, () => 1),
      ),
    /not in this match/,
  );
});

test("round-by-round and live matches refuse sealed lists", () => {
  const rounds = activeMatch("list-rounds");
  const live = { ...activeMatch("list-live"), format: "live" as const };

  assert.throws(
    () =>
      validateList(
        rounds,
        HOST,
        listOf(rounds, () => 1),
      ),
    /round by round/,
  );
  assert.throws(
    () =>
      validateList(
        live,
        HOST,
        listOf(live, () => 1),
      ),
    /round by round/,
  );
});

test("a match that hasn't started or has finished takes no lists", () => {
  const waiting = newMatch("list-waiting", "hall-of-fame", "sealed");
  const done = { ...sealedMatch("list-done"), status: "done" as const };

  assert.throws(() => validateList(waiting, HOST, []), /isn't taking lists/);
  assert.throws(
    () =>
      validateList(
        done,
        HOST,
        listOf(done, () => 1),
      ),
    /isn't taking lists/,
  );
});

test("a list missing a pool player is refused", () => {
  const m = sealedMatch("list-short");

  assert.throws(() => validateList(m, HOST, listOf(m, () => 2).slice(1)), /every player/);
});

test("a list naming a player twice is refused", () => {
  const m = sealedMatch("list-dup");
  const good = listOf(m, () => 2);

  assert.throws(() => validateList(m, HOST, [...good.slice(1), good[1]]), /twice/);
});

test("a list naming a player who isn't in the pool is refused", () => {
  const m = sealedMatch("list-stranger-player");
  const bad = listOf(m, () => 2).map((b, i) => (i === 0 ? { ...b, player_id: -5 } : b));

  assert.throws(() => validateList(m, HOST, bad), /isn't in this pool/);
});

test("a bid over budget, fractional, negative or not a number is refused", () => {
  const m = sealedMatch("list-amounts");

  for (const amount of [STARTING_BUDGET + 1, 1.5, -1, Number.NaN, "three", undefined]) {
    const bad = listOf(m, () => 2).map((b, i) => (i === 0 ? { ...b, amount: amount as number } : b));
    assert.throws(() => validateList(m, HOST, bad), /whole number/, `amount ${String(amount)}`);
  }
});

test(
  'a list line whose amount isn\'t a real number (null, "3") is refused',
  { todo: "violations.md: Sealed lists accept `null` and text amounts" },
  () => {
    const m = sealedMatch("list-null-text");

    for (const amount of [null, "3"]) {
      const bad = listOf(m, () => 2).map((b, i) => (i === 0 ? { ...b, amount: amount as unknown as number } : b));
      assert.throws(() => validateList(m, HOST, bad), MatchRuleError, `amount ${JSON.stringify(amount)}`);
    }
  },
);

test("a list that isn't an array is refused", () => {
  const m = sealedMatch("list-shape");

  for (const list of [null, "list", { 0: 1 }]) assert.throws(() => validateList(m, HOST, list), MatchRuleError);
});

// ── Resolving the draft (afterListPatch) ──────────────────────────

test("a lone list marks only its side in and reveals nothing of the draft", () => {
  const m = sealedMatch("lone-list");

  const patch = afterListPatch(
    m,
    listOf(m, () => 3),
    null,
  );

  assert.deepEqual(patch, { host_bid_in: true, guest_bid_in: false });
});

test("once both lists are in, the whole draft resolves with full rosters and every dollar accounted for, in every game type", () => {
  for (const cat of CATEGORIES) {
    for (let i = 0; i < 3; i++) {
      const m = sealedMatch(`sealed-${cat.id}-${i}`, cat.id);
      const host = listOf(m, (r, j) => ((r + j + i) % 4 === 0 ? "pass" : Math.max(0, Math.floor(r / 10) - (j % 4))));
      const guest = listOf(m, (r, j) => (j % 3 === 0 ? 9 : Math.floor(r / 20)));

      const end = apply(m, afterListPatch(m, host, guest));

      const where = `${cat.id} ${i}`;
      assert.equal(end.status, "done", where);
      const s = end.state!;
      assert.ok(s.userRoster.every(Boolean) && s.cpuRoster.every(Boolean), where);
      assert.ok(s.userBudget >= 0 && s.cpuBudget >= 0, where);
      const ids = [...s.userRoster, ...s.cpuRoster].map((e) => e!.player.id);
      assert.equal(new Set(ids).size, ids.length, `${where}: no player twice`);
      assert.equal(spentPlusLeft(s.userRoster, s.userBudget), STARTING_BUDGET, where);
      assert.equal(spentPlusLeft(s.cpuRoster, s.cpuBudget), STARTING_BUDGET, where);
      assert.equal(end.winner_id, end.series!.winner === "user" ? HOST : GUEST, where);
    }
  }
});

test("bids of 9, 9, 9: the first two win, and the third, now unaffordable, is dropped as a pass", () => {
  const m = sealedMatch("nines");
  const pool = sealedPool(m.state!);
  const host = listOf(m, (_r, i) => (i < 3 ? 9 : "pass"));
  const guest = listOf(m, () => "pass");

  const end = apply(m, afterListPatch(m, host, guest));

  const h = end.state!.history;
  const round = (id: number) => h.find((e) => e.player.id === id && !e.autoAwarded)!;
  assert.deepEqual([round(pool[0].id).winner, round(pool[0].id).amountPaid], ["user", 9]);
  assert.deepEqual([round(pool[1].id).winner, round(pool[1].id).amountPaid], ["user", 9]);
  assert.equal(round(pool[2].id).userDropped, 9, "only $7 left, so the $9 bid is dropped");
  assert.equal(round(pool[2].id).userPassed, true);
  assert.equal(spentPlusLeft(end.state!.userRoster, 0), 18);
});

test("a tie goes to the back of the pool, and the second tie on that player is a coin flip at the tied price", () => {
  const m = sealedMatch("sealed-ties");
  const pool = sealedPool(m.state!);
  const same = listOf(m, (_r, i) => (i === 0 ? 3 : "pass"));

  const end = apply(m, afterListPatch(m, same, same));

  const rounds = end.state!.history.filter((e) => e.player.id === pool[0].id);
  assert.equal(rounds[0].tie, true);
  assert.equal(rounds[0].winner, null);
  assert.equal(rounds[1].coinFlip, true);
  assert.notEqual(rounds[1].winner, null);
  assert.equal(rounds[1].amountPaid, 3);
});

test("the same two lists resolve to the same draft and series every time", () => {
  const m = sealedMatch("sealed-replay");
  const host = listOf(m, (r) => Math.floor(r / 15));
  const guest = listOf(m, () => 2);

  const a = apply(m, afterListPatch(m, host, guest));
  const b = apply(m, afterListPatch(m, host, guest));

  assert.deepEqual(a.state, b.state);
  assert.deepEqual(a.series, b.series);
  const w = finishWrites(a, a.state!, a.series!, { host: 1000, guest: 1000 });
  assert.equal(w.games[0].user_won, !w.games[1].user_won);
});

test("resolving lists on a match with no draft is refused", () => {
  assert.throws(() => afterListPatch(newMatch("no-draft", "hall-of-fame", "sealed"), [], []), /isn't in progress/);
});
