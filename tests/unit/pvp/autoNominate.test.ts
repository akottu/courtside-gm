// Out of time to nominate (autoNominatePatch, src/domain/pvp/pvpEngine.ts): the
// server puts the best-rated player who can be nominated up, for whoever's turn it was.
// Invalid input: n/a, it takes only the stored match row.
import assert from "node:assert/strict";
import { test } from "node:test";
import { autoNominatePatch, MatchRuleError, nominatePatch } from "@/domain/pvp/pvpEngine";
import { apply, HOST } from "../../helpers/pvp";
import { nominationMatch } from "../../helpers/corePvp";

const best = (ps: { id: number; rating: number }[]) => [...ps].sort((a, b) => b.rating - a.rating)[0];

// ── Happy ───────────────────────────────────────────────────────────

test("the host's clock runs out: the best-rated player left goes up, nominated by the host, and the guest nominates next", () => {
  const m = nominationMatch("autonom-host", "user");
  const top = best(m.state!.queue);

  const next = autoNominatePatch(m).state!;

  assert.equal(next.phase, "bidding");
  assert.equal(next.currentPlayer!.id, top.id);
  assert.deepEqual([next.nomination!.by, next.nomination!.next], ["user", "cpu"]);
});

test("the guest's clock runs out: the guest is the one recorded as nominating", () => {
  const m = nominationMatch("autonom-guest", "cpu");

  const next = autoNominatePatch(m).state!;

  assert.deepEqual([next.nomination!.by, next.nomination!.next], ["cpu", "user"]);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("the best player who just went unsold is skipped while others are left: the next best goes up", () => {
  const m = nominationMatch("autonom-held", "user");
  const s = m.state!;
  const top = best(s.queue);
  const held = { ...m, state: { ...s, nomination: { ...s.nomination!, hold: [top.id] } } };

  const next = autoNominatePatch(held).state!;

  assert.equal(next.currentPlayer!.id, best(s.queue.filter((p) => p.id !== top.id)).id);
});

test("when only unsold players are left, the best of them goes up after all", () => {
  const m = nominationMatch("autonom-only-held", "user");
  const s = m.state!;
  const left = s.queue.slice(0, 2);
  const onlyHeld = {
    ...m,
    state: { ...s, queue: left, nomination: { ...s.nomination!, hold: left.map((p) => p.id) } },
  };

  assert.equal(autoNominatePatch(onlyHeld).state!.currentPlayer!.id, best(left).id);
});

test("while a player is already up for bids it's refused: it's not time to nominate", () => {
  const m = nominationMatch("autonom-bidding", "user");
  const bidding = apply(m, nominatePatch(m, HOST, m.state!.queue[0].id));

  assert.throws(() => autoNominatePatch(bidding), { message: "It's not time to nominate." });
});

test("a Standard match (no nominations) is refused", () => {
  const m = nominationMatch("autonom-standard", "user");
  const standard = { ...m, state: { ...m.state!, phase: "bidding" as const, nomination: undefined } };

  assert.throws(() => autoNominatePatch(standard), MatchRuleError);
});

test("with nobody left in the queue it's refused: nobody left to nominate", () => {
  const m = nominationMatch("autonom-empty", "user");

  assert.throws(() => autoNominatePatch({ ...m, state: { ...m.state!, queue: [] } }), {
    message: "Nobody left to nominate.",
  });
});
