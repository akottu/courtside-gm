// Franchise Tag (src/domain/modes/franchiseTag.ts, the turns and prices in src/domain/draft/draft.ts):
// each GM tags a player before the bidding; his tagger pays half for him, the other GM double
// (all it has left, at most), and a player both tagged sells at his bid.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createModeDraft, flipPerspective, nominate, resolveRound, type DraftState } from "@/domain/draft/draft";
import { startTagging, tagging, taggedBy, tagPrice } from "@/domain/modes/franchiseTag";
import { drawPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";

function tagDraft(seed: string): DraftState {
  return withSeed(seed, () =>
    startTagging(createModeDraft({ category: "hall-of-fame", pool: drawPool("hall-of-fame"), difficulty: "starter" })),
  );
}

/** Both GMs tag (user first), then the first player is up. */
function tagged(seed: string, userTag: (s: DraftState) => number, cpuTag: (s: DraftState) => number): DraftState {
  let s = tagDraft(seed);
  s = nominate(s, "user", userTag(s));
  return nominate(s, "cpu", cpuTag(s));
}

const bid = (amount: number) => ({ passed: false, amount }) as const;
const pass = { passed: true } as const;

// ── Happy ───────────────────────────────────────────────────────────

test("the price: half (rounded up) for his tagger, double for the other GM, the bid if both tagged him", () => {
  const tags = { user: 7, cpu: 9 };
  assert.equal(tagPrice(11, "user", 7, tags, 25), 6);
  assert.equal(tagPrice(8, "cpu", 7, tags, 25), 16);
  assert.equal(tagPrice(8, "cpu", 5, tags, 25), 8, "nobody's tag");
  assert.equal(tagPrice(8, "user", 4, { user: 4, cpu: 4 }, 25), 8, "both tagged him");
});

test("the draft opens on the tags: the user's turn, then the CPU's, then the first player is up", () => {
  let s = tagDraft("ft-turns");
  assert.ok(tagging(s));
  assert.equal(s.phase, "nominating");
  const first = s.queue[0];
  s = nominate(s, "user", s.queue[3].id);
  assert.equal(s.nomination!.next, "cpu");
  s = nominate(s, "cpu", s.queue[5].id);
  assert.ok(!tagging(s));
  assert.equal(s.phase, "bidding");
  assert.equal(s.currentPlayer!.id, first.id);
});

test("winning your own tag at $11 costs $6: the money, the roster, the reveal and the history all say so", () => {
  const s = tagged(
    "ft-half",
    (d) => d.queue[0].id,
    (d) => d.queue[5].id,
  );
  const player = s.currentPlayer!;
  const sold = resolveRound(s, bid(11), bid(4));
  assert.equal(sold.userBudget, s.userBudget - 6);
  assert.equal(sold.userRoster.find((e) => e?.player.id === player.id)!.paid, 6);
  assert.deepEqual(sold.reveal!.tagged, { by: ["user"], bid: 11, price: 6 });
  assert.equal(sold.history.at(-1)!.amountPaid, 6);
  assert.deepEqual(taggedBy(sold, player.id), ["user"]);
});

test("winning the other GM's tag at $8 costs $16", () => {
  const s = tagged(
    "ft-double",
    (d) => d.queue[4].id,
    (d) => d.queue[0].id,
  );
  const sold = resolveRound(s, bid(8), pass);
  assert.equal(sold.userBudget, s.userBudget - 16);
  assert.deepEqual(sold.reveal!.tagged, { by: ["cpu"], bid: 8, price: 16 });
});

test("seen from the other side, the tags swap", () => {
  const s = tagged(
    "ft-flip",
    (d) => d.queue[2].id,
    (d) => d.queue[6].id,
  );
  const f = flipPerspective(s);
  assert.deepEqual(f.tags, { user: s.tags!.cpu, cpu: s.tags!.user });
});

// ── Sad ─────────────────────────────────────────────────────────────

test("double is capped at all the winner has left", () => {
  const s = tagged(
    "ft-cap",
    (d) => d.queue[4].id,
    (d) => d.queue[0].id,
  );
  const sold = resolveRound(s, bid(20), pass);
  assert.equal(sold.userBudget, 0);
  assert.equal(sold.reveal!.tagged!.price, s.userBudget);
});

test("an untagged player sells at his bid", () => {
  const s = tagged(
    "ft-none",
    (d) => d.queue[4].id,
    (d) => d.queue[5].id,
  );
  const sold = resolveRound(s, bid(7), bid(3));
  assert.equal(sold.userBudget, s.userBudget - 7);
  assert.equal(sold.reveal!.tagged, undefined);
});

test("the CPU can't tag on the user's turn, nor the user tag twice", () => {
  const s = tagDraft("ft-wrong");
  assert.equal(nominate(s, "cpu", s.queue[0].id), s);
  const one = nominate(s, "user", s.queue[0].id);
  assert.equal(nominate(one, "user", s.queue[1].id), one);
});

// ── Invalid input ───────────────────────────────────────────────────

test("a player who isn't on the board can't be tagged", () => {
  const s = tagDraft("ft-invalid");
  assert.equal(nominate(s, "user", -1), s);
});
