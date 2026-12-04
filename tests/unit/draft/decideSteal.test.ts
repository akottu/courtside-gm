// Taking or letting go of a steal (decideSteal; src/domain/draft/draft.ts):
// taking him moves the player to your roster at the steal price, refunds the
// side that won him and uses up one of your steals; letting him go leaves
// everything as it was. Only the side on offer can decide, only while it's open.
import assert from "node:assert/strict";
import { test } from "node:test";
import { decideSteal } from "@/domain/draft/draft";
import { stealDraft, wonBy } from "../../helpers/steal";

const offered = (seed: string) => wonBy(stealDraft(seed), "cpu", 8);
const has = (roster: ReturnType<typeof offered>["userRoster"], id: number) => roster.some((e) => e?.player.id === id);

// ── Happy ────────────────────────────────────────────────────────────

test("taking the steal moves him to your roster at the steal price and refunds the CPU", () => {
  const s = offered("steal-take");
  const id = s.steal!.offer!.player.id;
  const next = decideSteal(s, "user", true);

  assert.ok(has(next.userRoster, id));
  assert.ok(!has(next.cpuRoster, id));
  assert.equal(next.userRoster.find((e) => e?.player.id === id)?.paid, 12);
  assert.equal(next.userBudget, s.userBudget - 12);
  assert.equal(next.cpuBudget, s.cpuBudget + 8);
  assert.deepEqual(next.steal?.left, { user: 1, cpu: 2 });
  assert.equal(next.steal?.last?.by, "user");
  assert.deepEqual(next.history.at(-1)?.stolen, { by: "user", price: 12 });
  assert.equal(next.phase, "bidding");
});

test("letting him go keeps him with the CPU and keeps your steal", () => {
  const s = offered("steal-pass");
  const id = s.steal!.offer!.player.id;
  const next = decideSteal(s, "user", false);

  assert.ok(has(next.cpuRoster, id));
  assert.equal(next.userBudget, s.userBudget);
  assert.deepEqual(next.steal?.left, { user: 2, cpu: 2 });
  assert.equal(next.steal?.offer, null);
  assert.equal(next.phase, "bidding");
});

// ── Sad ──────────────────────────────────────────────────────────────

test("after both steals are used, the next win offers nothing", () => {
  let s = decideSteal(offered("steal-twice"), "user", true);
  s = decideSteal(wonBy(s, "cpu", 2), "user", true);
  assert.equal(s.steal?.left.user, 0);
  assert.equal(wonBy(s, "cpu", 2).phase, "bidding");
});

// ── Invalid ──────────────────────────────────────────────────────────

test("the side not on offer can't decide", () => {
  const s = offered("steal-wrong-side");
  assert.equal(decideSteal(s, "cpu", true), s);
});

test("no steal is open while bidding", () => {
  const s = stealDraft("steal-closed");
  assert.equal(decideSteal(s, "user", true), s);
});
