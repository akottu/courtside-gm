// A guest's first visit (src/domain/draft/firstDraft.ts): who lands in a first draft instead of the home page
// (startsFirstDraft), the coach's line above the bid pad as the draft goes (firstDraftCoach), and the result's
// headline (firstDraftHeadline).
import assert from "node:assert/strict";
import { test } from "node:test";
import { advanceAfterReveal, createDraft, resolveRound, type DraftState } from "@/domain/draft/draft";
import { FIRST_DRAFT_POOL, firstDraftCoach, firstDraftHeadline, startsFirstDraft } from "@/domain/draft/firstDraft";
import { getPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";
import { STARTING_BUDGET } from "@/domain/types";

const CHROME = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1";
const newVisitor = { visited: false, hasSession: false, hash: "", userAgent: CHROME };

const fresh = (seed = "fd") => withSeed(seed, () => createDraft(FIRST_DRAFT_POOL, getPool(FIRST_DRAFT_POOL)));
/** One sale: both sides act on the player up, then the reveal is done (the pick placed where it fits). */
const sale = (s: DraftState, user: number | "pass", cpu: number | "pass") =>
  withSeed("fd-sale", () =>
    advanceAfterReveal(
      resolveRound(
        s,
        user === "pass" ? { passed: true } : { passed: false, amount: user },
        cpu === "pass" ? { passed: true } : { passed: false, amount: cpu },
      ),
    ),
  );

// ── Happy ───────────────────────────────────────────────────────────

test("a new visitor on a phone lands in a first draft", () => {
  assert.equal(startsFirstDraft(newVisitor), true);
});

test("before the first bid: the coach says both sides have $25 and who's up", () => {
  const s = fresh();
  const line = firstDraftCoach(s)!;
  assert.equal(line.tone, "start");
  assert.match(line.text, new RegExp(`\\$${STARTING_BUDGET} to sign a starting five`));
  assert.ok(line.text.includes(s.currentPlayer!.name), "names the player up for bid");
});

test("after you win a player: what you paid, what the CPU bid, what's left and who's next", () => {
  const s = fresh();
  const first = s.currentPlayer!.name;
  const after = sale(s, 7, 3);
  const line = firstDraftCoach(after)!;
  assert.deepEqual([line.tone, line.title], ["won", `Signed · ${first} for $7`]);
  assert.ok(line.text.startsWith("The CPU bid $3."));
  assert.ok(line.text.includes(`You have $${after.userBudget} for 4 more starters.`));
  assert.ok(line.text.endsWith(`Spend big on ${after.currentPlayer!.name}, or save it?`));
});

test("after the CPU wins a player: what it paid, what you bid and who's next", () => {
  const s = fresh();
  const first = s.currentPlayer!.name;
  const after = sale(s, 2, 6);
  const line = firstDraftCoach(after)!;
  assert.deepEqual([line.tone, line.title], ["lost", `The CPU got ${first} for $6`]);
  assert.ok(line.text.startsWith("You bid $2."));
  assert.ok(line.text.includes(`You have $${STARTING_BUDGET} for 5 more starters.`));
  assert.ok(line.text.endsWith(`Next up: ${after.currentPlayer!.name}.`));
});

test("a signing to place: the coach asks where he plays", () => {
  const s = fresh();
  const placing: DraftState = {
    ...s,
    phase: "placing",
    pendingSide: "user",
    pendingEntry: { player: s.currentPlayer!, paid: 5, userBid: 5, cpuBid: 0 },
    placementOptions: [0, 1],
  };
  const line = firstDraftCoach(placing)!;
  assert.deepEqual([line.tone, line.title], ["place", `Where does ${s.currentPlayer!.name} play?`]);
});

test("the headline: Champions for a win, a sweep called out, So close for a one-game loss", () => {
  assert.equal(firstDraftHeadline(4, 2), "Champions");
  assert.equal(firstDraftHeadline(4, 0), "Champions, in a sweep");
  assert.equal(firstDraftHeadline(3, 4), "So close");
  assert.equal(firstDraftHeadline(1, 4), "Not this time");
  assert.equal(firstDraftHeadline(0, 4), "Swept");
});

// ── Sad ─────────────────────────────────────────────────────────────

test("anyone who has been here, is signed in, or is coming back from Google sign-in gets the home page", () => {
  assert.equal(startsFirstDraft({ ...newVisitor, visited: true }), false);
  assert.equal(startsFirstDraft({ ...newVisitor, hasSession: true }), false);
  assert.equal(startsFirstDraft({ ...newVisitor, hash: "#access_token=abc&token_type=bearer" }), false);
});

test("search engines get the home page, not a draft", () => {
  const googlebot = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
  assert.equal(startsFirstDraft({ ...newVisitor, userAgent: googlebot }), false);
  assert.equal(startsFirstDraft({ ...newVisitor, userAgent: "Chrome-Lighthouse" }), false);
});

test("both sides pass: nobody wanted him, and the coach still says what's left", () => {
  const s = fresh();
  const first = s.currentPlayer!.name;
  const line = firstDraftCoach(sale(s, "pass", "pass"))!;
  assert.deepEqual([line.tone, line.title], ["even", `Nobody wanted ${first}`]);
  assert.ok(line.text.includes(`You have $${STARTING_BUDGET} for 5 more starters.`));
});

test("equal bids: a tie, and he comes back up later", () => {
  const s = fresh();
  const first = s.currentPlayer!.name;
  const line = firstDraftCoach(sale(s, 4, 4))!;
  assert.deepEqual([line.tone, line.title], ["even", `Tied for ${first}`]);
  assert.ok(line.text.startsWith("You both bid $4, so he comes back up later."));
});

// ── Invalid input ───────────────────────────────────────────────────

test("a finished draft has no coaching", () => {
  assert.equal(firstDraftCoach({ ...fresh(), phase: "done" }), null);
});

test("an empty user agent (a script with none) still counts as a person", () => {
  assert.equal(startsFirstDraft({ ...newVisitor, userAgent: "" }), true);
});
