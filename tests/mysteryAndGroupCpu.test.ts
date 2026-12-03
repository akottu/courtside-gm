import assert from "node:assert/strict";
import { test } from "node:test";
import playersData from "@/content/players.json";
import {
  createModeDraft,
  placeUserPick,
  resolveRound,
  settle,
  submitUserAction,
  type DraftState,
} from "@/domain/draft/draft";
import {
  HINT_COSTS,
  HINT_TYPES,
  hintsBought,
  isHintType,
  redactState,
  revealAll,
  revealHint,
  type HintType,
} from "@/domain/modes/mystery";
import {
  HINT_POLICY,
  chooseHints,
  hintSpend,
  hintsHeld,
  isMysteryDraft,
  matching,
  mysteryView,
  revealedIds,
  withHints,
} from "@/domain/cpu/mysteryBrain";
import { brainHints, sharpnessOf } from "@/domain/cpu/cpuBrain";
import { classicGroupBid, groupBrainBid, groupSeatValue } from "@/domain/cpu/groupBrain";
import {
  createGroupDraft,
  groupBidders,
  groupOpenSlots,
  groupOwing,
  resolveGroupRound,
  startGroupRounds,
  type GroupAction,
  type GroupState,
} from "@/domain/pvp/groupDraft";
import type { CpuDifficulty } from "@/domain/cpu/cpu";
import { drawPool, getPool } from "@/domain/players/pools";
import { TIERS, getTier } from "@/domain/players/tiers";
import { withSeed } from "@/domain/rng";
import { ROSTER_SIZE, STARTING_BUDGET, type Player, type RosterEntry, type Side } from "@/domain/types";

const P = playersData as Player[];
const CATEGORY = "modern-day";

// ── Helpers ────────────────────────────────────────────────────────

const mysteryDraft = (seed: string, difficulty: CpuDifficulty = "starter", category = CATEGORY): DraftState =>
  withSeed(seed, () => createModeDraft({ category, pool: drawPool(category), difficulty, mode: "mystery" }));

const entry = (player: Player, paid = 0): RosterEntry => ({ player, paid, userBid: paid, cpuBid: 0 });
const paidBy = (roster: (RosterEntry | null)[]) => roster.reduce((t, e) => t + (e?.paid ?? 0), 0);
const byRating = (players: Player[]) => [...players].sort((a, b) => a.rating - b.rating);
const costOf = (hints: HintType[]) => hints.reduce((t, h) => t + HINT_COSTS[h], 0);
const CHEAP: HintType[] = (["position", "era", "team"] as HintType[]).filter((h) => HINT_COSTS[h] === 1);

interface CpuPurchase {
  hints: HintType[];
  budgetAfter: number;
  openSpots: number;
}

/**
 * Plays a whole Mystery draft against the CPU. The user buys hints with the
 * same rule a sharp CPU would (from its own side) and bids a few dollars on
 * everyone. Records what the CPU bought each round.
 */
function playMystery(seed: string, difficulty: CpuDifficulty) {
  return withSeed(seed, () => {
    let s = createModeDraft({ category: CATEGORY, pool: drawPool(CATEGORY), difficulty, mode: "mystery" });
    const purchases: CpuPurchase[] = [];
    const budgets: number[] = [];
    for (let guard = 0; guard < 300; guard++) {
      s = settle(s);
      if (s.phase === "done") break;
      if (s.phase === "bidding") {
        s = withHints(
          s,
          "user",
          chooseHints(s, "user", 1, () => 0.5),
        );
        const before = s;
        s = submitUserAction(s, { passed: false, amount: Math.min(s.userBudget, 3) });
        const got = s.mysteryHints?.cpu;
        const spentNow = hintSpend(s, "cpu") - hintSpend(before, "cpu");
        if (spentNow > 0 && got) {
          const held = hintsHeld(before, "cpu");
          purchases.push({
            hints: got.hints.filter((h) => !held.includes(h)),
            budgetAfter: before.cpuBudget - spentNow,
            openSpots: before.cpuRoster.filter((e) => !e).length,
          });
        }
      } else if (s.phase === "placing" && s.placementOptions) {
        s = placeUserPick(s, s.placementOptions[0]);
      } else break;
      budgets.push(s.userBudget, s.cpuBudget);
    }
    return { s, purchases, budgets };
  });
}

const seats = (n: number) => Array.from({ length: n }, (_, i) => ({ userId: `cpu-${i}`, name: `CPU ${i}` }));

/** Plays a round-by-round group draft with every seat bid by the group CPU at its level. */
function playGroup(seed: string, tiers: CpuDifficulty[]) {
  return withSeed(seed, () => {
    let s = startGroupRounds(createGroupDraft(CATEGORY as GroupState["category"], P, seats(tiers.length)));
    const bids: { seat: number; budget: number; action: GroupAction }[] = [];
    for (let guard = 0; guard < 300 && !s.done; guard++) {
      const actions: Record<number, GroupAction> = {};
      for (const seat of groupOwing(s)) {
        actions[seat] = groupBrainBid(s, seat, tiers[seat]);
        bids.push({ seat, budget: s.seats[seat].budget, action: actions[seat] });
      }
      s = resolveGroupRound(s, actions);
    }
    return { s, bids };
  });
}

// ── Mystery: hints ─────────────────────────────────────────────────

test("Mystery hint list matches the price list and recognises only real hint names", () => {
  assert.deepEqual([...HINT_TYPES].sort(), Object.keys(HINT_COSTS).sort());
  for (const h of HINT_TYPES) {
    assert.ok(isHintType(h), h);
    assert.ok(Number.isInteger(HINT_COSTS[h]) && HINT_COSTS[h] > 0, `${h} costs a positive whole amount`);
  }
  for (const bad of ["rating ", "Rating", "name", "", null, undefined, 3, {}]) assert.equal(isHintType(bad), false);
});

test("Each hint reveals the right fact about the hidden player and nothing else", () => {
  for (const p of getPool(CATEGORY).slice(0, 40)) {
    const tier = TIERS.find((t) => p.rating >= t.min && p.rating <= t.max)!;
    assert.deepEqual(revealHint(p, "position"), { position: p.positions[0] });
    assert.deepEqual(revealHint(p, "era"), { era: p.era });
    assert.deepEqual(revealHint(p, "team"), { team: p.teams[0] });
    assert.deepEqual(revealHint(p, "tier"), { tier: tier.name, tierColor: tier.color, number: p.number });
    assert.deepEqual(revealHint(p, "rating"), {
      rating: p.rating,
      tier: tier.name,
      tierColor: tier.color,
      number: p.number,
    });
  }
});

test("Revealed facts combine every hint bought, and an empty set reveals nothing", () => {
  const p = getPool(CATEGORY)[0];
  assert.deepEqual(revealAll(p, {}), {});
  assert.deepEqual(revealAll(p, { position: false, era: false }), {});
  const r = revealAll(p, { position: true, team: true, rating: true });
  assert.equal(r.position, p.positions[0]);
  assert.equal(r.team, p.teams[0]);
  assert.equal(r.rating, p.rating);
  assert.equal(r.tier, getTier(p.rating).name);
  assert.equal(r.era, undefined);
});

test("A hint already covered by what's revealed counts as bought (the rating covers the tier)", () => {
  const p = getPool(CATEGORY)[0];
  assert.deepEqual(hintsBought({}), { position: false, era: false, team: false, tier: false, rating: false });
  assert.deepEqual(hintsBought(revealAll(p, { rating: true })), {
    position: false,
    era: false,
    team: false,
    tier: true,
    rating: true,
  });
  assert.deepEqual(hintsBought(revealAll(p, { tier: true })).rating, false);
  for (const h of HINT_TYPES) assert.equal(hintsBought(revealHint(p, h))[h], true, h);
});

test("Buying hints charges their listed cost to the buyer only and records them on that player", () => {
  const s = mysteryDraft("m-buy");
  assert.ok(isMysteryDraft(s));
  for (const side of ["user", "cpu"] as Side[]) {
    const other: Side = side === "user" ? "cpu" : "user";
    const hints: HintType[] = ["position", "tier", "rating"];
    const after = withHints(s, side, hints);
    const budget = (x: DraftState, sd: Side) => (sd === "user" ? x.userBudget : x.cpuBudget);
    assert.equal(budget(after, side), STARTING_BUDGET - costOf(hints));
    assert.equal(budget(after, other), STARTING_BUDGET);
    assert.deepEqual(hintsHeld(after, side), hints);
    assert.deepEqual(hintsHeld(after, other), []);
    assert.equal(hintSpend(after, side), costOf(hints));
    assert.equal(hintSpend(after, other), 0);
  }
  // Buying nothing changes nothing.
  assert.equal(withHints(s, "user", []), s);
});

test("Hints belong to the player up now: the next player starts with none, but spending adds up", () => {
  const s = mysteryDraft("m-next");
  const a = withHints(s, "user", ["era"]);
  const b = withHints(a, "user", ["team"]);
  assert.deepEqual(hintsHeld(b, "user"), ["era", "team"]);
  const next = { ...b, currentPlayer: b.queue[0], queue: b.queue.slice(1) };
  assert.deepEqual(hintsHeld(next, "user"), []);
  const c = withHints(next, "user", ["tier"]);
  assert.deepEqual(hintsHeld(c, "user"), ["tier"]);
  assert.equal(hintSpend(c, "user"), HINT_COSTS.era + HINT_COSTS.team + HINT_COSTS.tier);
  assert.equal(c.userBudget, STARTING_BUDGET - hintSpend(c, "user"));
});

test("Money spent on hints is money you can't bid: a bid over what's left is cut to what's left", () => {
  const s = withHints(mysteryDraft("m-bid"), "user", ["rating", "tier"]);
  const left = STARTING_BUDGET - HINT_COSTS.rating - HINT_COSTS.tier;
  assert.equal(s.userBudget, left);
  const after = withSeed("m-bid-r", () =>
    resolveRound(s, { passed: false, amount: STARTING_BUDGET }, { passed: false, amount: 0 }),
  );
  assert.equal(after.reveal?.winner, "user");
  assert.equal(after.reveal?.amountPaid, left);
  assert.equal(after.userBudget, 0);
});

test("The masked copy hides everyone not yet seen but keeps rosters, budgets and history", () => {
  const start = mysteryDraft("m-mask");
  const played = withSeed("m-mask-r", () =>
    settle(resolveRound(start, { passed: false, amount: 6 }, { passed: false, amount: 2 })),
  );
  const masked = redactState(played);
  const hidden = [masked.currentPlayer!, ...masked.queue, ...masked.pool];
  for (const p of hidden) {
    assert.equal(p.name, "Mystery Player");
    assert.equal(p.rating, 0);
    assert.deepEqual(p.positions, []);
    assert.deepEqual(p.teams, []);
    assert.equal(p.era, "");
    assert.ok(p.id < 0, "masked ids can't be looked up");
  }
  assert.equal(new Set(hidden.map((p) => p.id)).size, hidden.length, "masked ids are distinct");
  assert.equal(masked.queue.length, played.queue.length);
  assert.equal(masked.pool.length, played.pool.length);
  assert.deepEqual(masked.userRoster, played.userRoster);
  assert.deepEqual(masked.cpuRoster, played.cpuRoster);
  assert.deepEqual(masked.history, played.history);
  assert.equal(masked.userBudget, played.userBudget);
  assert.equal(masked.cpuBudget, played.cpuBudget);
  assert.equal(redactState({ ...played, currentPlayer: null }).currentPlayer, null);
});

// ── Mystery: what the CPU knows ────────────────────────────────────

test("The Mystery CPU doesn't see the player up for bid, only what its own hints told it", () => {
  const s = mysteryDraft("m-view");
  const real = s.currentPlayer!;
  const blind = mysteryView(s, "k").currentPlayer!;
  assert.equal(blind.name, "Mystery Player");
  assert.equal(blind.era, "");
  assert.deepEqual(blind.teams, []);
  assert.equal(blind.positions.length, 1);

  // The user's hints are no help to the CPU.
  const userHinted = mysteryView(withHints(s, "user", ["rating", "team", "era"]), "k").currentPlayer!;
  assert.deepEqual(userHinted, blind);

  const told = mysteryView(withHints(s, "cpu", ["rating", "team", "era", "position"]), "k").currentPlayer!;
  assert.equal(told.rating, real.rating);
  assert.deepEqual(told.teams, [real.teams[0]]);
  assert.equal(told.era, real.era);
  assert.deepEqual(told.positions, real.positions);
});

test("With no hints, the CPU pictures any hidden player at the same rating", () => {
  const s = mysteryDraft("m-same");
  const pictured = (p: Player) => mysteryView({ ...s, currentPlayer: p }, "k").currentPlayer!.rating;
  const sorted = byRating(s.pool);
  assert.notEqual(sorted[0].rating, sorted[sorted.length - 1].rating);
  assert.equal(pictured(sorted[0]), pictured(sorted[sorted.length - 1]));
});

test("The CPU imagines the players still to come without learning who they are", () => {
  const s = mysteryDraft("m-queue");
  const view = mysteryView(s, "k");
  assert.equal(view.queue.length, s.queue.length);
  view.queue.forEach((p, i) => {
    assert.equal(p.id, s.queue[i].id, "same slots in the same order");
    assert.equal(p.name, "Mystery Player");
  });
  // Every imagined rating is one the pool really has.
  const ratings = new Set(getPool(CATEGORY).map((p) => p.rating));
  for (const p of view.queue) assert.ok(ratings.has(p.rating));
});

test("Players already won or passed back count as seen, and the CPU sees them as they are", () => {
  const start = mysteryDraft("m-seen");
  const up = start.currentPlayer!;
  assert.equal(revealedIds(start).size, 0);
  const passed = withSeed("m-seen-r", () => resolveRound(start, { passed: true }, { passed: true }));
  assert.ok(revealedIds(passed).has(up.id));
  // When he comes up again, he isn't a mystery: the CPU sees him and buys no hints on him.
  const again = { ...settle(passed), currentPlayer: up };
  assert.deepEqual(mysteryView(again, "k").currentPlayer, up);
  assert.deepEqual(
    chooseHints(again, "cpu", 1, () => 0),
    [],
  );
  assert.deepEqual(
    chooseHints(again, "cpu", 0, () => 0),
    [],
  );
});

test("Candidates matching a hint share that fact with the real player", () => {
  const pool = getPool(CATEGORY);
  const real = pool[5];
  for (const h of ["position", "era", "team", "tier"] as HintType[]) {
    const fits = matching(pool, real, [h]);
    assert.ok(fits.length >= 1 && fits.length < pool.length, h);
    for (const p of fits) assert.deepEqual(revealHint(p, h)[h], revealHint(real, h)[h], h);
  }
  assert.ok(matching(pool, real, ["rating"]).every((p) => p.rating === real.rating));
  assert.deepEqual(matching(pool, real, []), pool);
});

// ── Mystery: when the CPU buys hints ───────────────────────────────

test("A beginner CPU sometimes buys one cheap hint, keeping at least $2 back", () => {
  const s = mysteryDraft("m-beg");
  const whim = chooseHints(s, "cpu", 0, () => 0);
  assert.equal(whim.length, 1);
  assert.ok(CHEAP.includes(whim[0]));
  assert.deepEqual(
    chooseHints(s, "cpu", 0, () => 0.999),
    [],
    "no whim, no hint",
  );
  // Too little money: no hint even on a whim.
  for (const budget of [0, 1, 2])
    assert.deepEqual(
      chooseHints({ ...s, cpuBudget: budget }, "cpu", 0, () => 0),
      [],
    );
  assert.equal(chooseHints({ ...s, cpuBudget: 3 }, "cpu", 0, () => 0).length, 1);
});

test("A sharp CPU buys the tier when the player could be anyone, and keeps money back for its open spots", () => {
  const s = mysteryDraft("m-sharp");
  assert.deepEqual(
    chooseHints(s, "cpu", 1, () => 0.5),
    ["tier"],
  );
  // It won't buy one it already holds.
  assert.deepEqual(
    chooseHints(withHints(s, "cpu", ["tier"]), "cpu", 1, () => 0.5),
    [],
  );
  // It keeps back $keepPerSlot per open spot after a hint.
  const keep = ROSTER_SIZE * HINT_POLICY.keepPerSlot;
  assert.deepEqual(
    chooseHints({ ...s, cpuBudget: keep + HINT_COSTS.tier - 1 }, "cpu", 1, () => 0.5),
    [],
  );
  assert.deepEqual(
    chooseHints({ ...s, cpuBudget: keep + HINT_COSTS.tier }, "cpu", 1, () => 0.5),
    ["tier"],
  );
  // It reads its own side's money and roster: from the user side with no money, nothing.
  assert.deepEqual(
    chooseHints({ ...s, userBudget: 0 }, "user", 1, () => 0.5),
    [],
  );
});

test("A sharp CPU skips the tier when every player who could be up is rated about the same", () => {
  // GOAT Debate is fifteen all-time greats at their peaks. Once its lowest-rated players are
  // seen (on the CPU's roster), everyone left is close enough that the tier tells it too little.
  // (Was Fan Favorites, until that pool became the All-Star vote leaders' seasons, 2026-12-02.)
  const pool = byRating(withSeed("m-flat-pool", () => getPool("goat-debate")));
  const seen = pool.slice(0, 3).map((p) => entry(p));
  const s = { ...mysteryDraft("m-flat", "legend", "goat-debate"), cpuRoster: [...seen, null, null] };
  for (const p of pool.slice(3)) {
    assert.deepEqual(
      chooseHints({ ...s, currentPlayer: p }, "cpu", 1, () => 0.5),
      [],
      p.name,
    );
  }
});

test("A sharp CPU pays for the exact rating only on a player in the pool's top tier", () => {
  // #1 Picks runs from busts to seven Diamonds spread enough (95 to 98) that the tier and
  // then the exact rating are worth knowing. Two spots open with $25: money for both
  // hints. (Re-picked 2026-12-02: season versions bunched most pools' top tiers too close
  // together for the exact rating to be worth $3; this one has one season per player.)
  const category = "number-one-picks";
  // Seeded all the same: in other pools which season of a player is dealt is a draw.
  const pool = byRating(withSeed("m-top-pool", () => getPool(category)));
  const s0 = mysteryDraft("m-top", "legend", category);
  const filled = pool.slice(0, 3).map((p) => entry(p));
  const s = { ...s0, cpuRoster: [...filled, null, null] };
  // The pool's top tier whose ratings differ: its 99s (Galaxy) are all one rating, so the
  // tier hint already says how good they are.
  const ratingsIn = (name: string) => new Set(pool.filter((p) => getTier(p.rating).name === name).map((p) => p.rating));
  const best = TIERS.find((t) => ratingsIn(t.name).size >= 2)!.name;
  let ratingBought = 0;
  for (const p of pool.slice(3)) {
    const hints = withSeed(`m-top-${p.id}`, () => chooseHints({ ...s, currentPlayer: p }, "cpu", 1, () => 0.5));
    if (hints.includes("rating")) {
      ratingBought++;
      assert.ok(hints.includes("tier"), "the rating comes after the tier");
      assert.equal(getTier(p.rating).name, best, `${p.name} is in the top tier`);
    }
  }
  assert.ok(ratingBought > 0, "it does buy the rating on top-tier players");
});

test("Nobody buys hints once their roster is full", () => {
  const s = mysteryDraft("m-full");
  const full = s.pool.slice(1, 1 + ROSTER_SIZE).map((p) => entry(p));
  assert.deepEqual(
    chooseHints({ ...s, cpuRoster: full }, "cpu", 1, () => 0),
    [],
  );
  assert.deepEqual(
    chooseHints({ ...s, cpuRoster: full }, "cpu", 0, () => 0),
    [],
  );
  assert.deepEqual(
    chooseHints({ ...s, currentPlayer: null }, "cpu", 1, () => 0),
    [],
  );
});

test("The CPU's hint choice for a moment is the same every time it's asked", () => {
  const s = mysteryDraft("m-det", "pro");
  const a = brainHints(s);
  const b = withSeed("other-seed", () => brainHints(s));
  assert.deepEqual(a, b);
});

// ── Mystery: whole drafts ──────────────────────────────────────────

test("Seeded Mystery drafts finish with full legal rosters, and no side spends more than its budget", () => {
  const levels: CpuDifficulty[] = ["rookie", "pro", "starter", "superstar"];
  for (const level of levels) {
    for (let k = 0; k < 3; k++) {
      const { s, budgets } = playMystery(`mystery-${level}-${k}`, level);
      const label = `${level} #${k}`;
      assert.equal(s.phase, "done", label);
      assert.ok(
        budgets.every((b) => b >= 0),
        `${label}: a budget went negative`,
      );
      const ids = [...s.userRoster, ...s.cpuRoster].map((e) => {
        assert.ok(e, `${label}: every roster spot filled`);
        return e!.player.id;
      });
      assert.equal(ids.length, 2 * ROSTER_SIZE);
      assert.equal(new Set(ids).size, ids.length, `${label}: nobody drafted twice`);
      const poolIds = new Set([...s.pool, ...(s.reservePool ?? [])].map((p) => p.id));
      assert.ok(
        ids.every((id) => poolIds.has(id)),
        `${label}: everyone came from the pool`,
      );
      // Players + hints + what's left = the starting budget, for both sides.
      assert.equal(paidBy(s.cpuRoster) + hintSpend(s, "cpu") + s.cpuBudget, STARTING_BUDGET, label);
      assert.equal(paidBy(s.userRoster) + hintSpend(s, "user") + s.userBudget, STARTING_BUDGET, label);
    }
  }
});

test("In a Mystery draft a beginner CPU buys at most one cheap hint a player, a sharp one only tier and rating", () => {
  let beginnerHints = 0;
  for (const level of ["rookie", "pro"] as const) {
    assert.ok(sharpnessOf("standard", level) < sharpnessOf("standard", "superstar"));
    for (let k = 0; k < 3; k++) {
      for (const p of playMystery(`mystery-${level}-${k}`, level).purchases) {
        beginnerHints++;
        assert.equal(p.hints.length, 1);
        assert.ok(CHEAP.includes(p.hints[0]), p.hints[0]);
        assert.ok(p.budgetAfter >= 2, "keeps $2 back");
      }
    }
  }
  assert.ok(beginnerHints > 0, "beginners do buy hints now and then");

  let sharpHints = 0;
  for (const level of ["superstar", "legend"] as CpuDifficulty[]) {
    for (let k = 0; k < (level === "legend" ? 1 : 3); k++) {
      for (const p of playMystery(`mystery-${level}-${k}`, level).purchases) {
        sharpHints++;
        assert.ok(
          p.hints.every((h) => h === "tier" || h === "rating"),
          p.hints.join(),
        );
        if (p.hints.includes("rating")) assert.ok(p.hints.includes("tier"));
        const keep = Math.max(3, p.openSpots * HINT_POLICY.keepPerSlot);
        assert.ok(p.budgetAfter >= keep, `kept $${p.budgetAfter}, wanted $${keep} back`);
      }
    }
  }
  assert.ok(sharpHints > 0, "sharp levels do buy hints");
});

// ── Group drafts ───────────────────────────────────────────────────

test("Group CPU bids are whole dollars within each seat's budget, and every seat ends with a full roster", () => {
  const tiers: CpuDifficulty[] = ["rookie", "pro", "starter", "all-star", "superstar", "rookie", "pro", "starter"];
  for (let k = 0; k < 3; k++) {
    const { s, bids } = playGroup(`group-legal-${k}`, tiers);
    assert.ok(s.done);
    for (const b of bids) {
      if (b.action.passed) continue;
      assert.ok(Number.isInteger(b.action.amount), `seat ${b.seat} bid ${b.action.amount}`);
      assert.ok(
        b.action.amount >= 0 && b.action.amount <= b.budget,
        `seat ${b.seat}: $${b.action.amount}/$${b.budget}`,
      );
    }
    const ids = s.seats.flatMap((seat) =>
      seat.roster.map((e) => {
        assert.ok(e, "every roster spot filled");
        return e!.player.id;
      }),
    );
    assert.equal(ids.length, tiers.length * ROSTER_SIZE);
    assert.equal(new Set(ids).size, ids.length, "each player drafted once");
    for (const seat of s.seats) {
      assert.ok(seat.budget >= 0);
      assert.equal(paidBy(seat.roster) + seat.budget, STARTING_BUDGET);
    }
  }
});

test("Look-ahead group CPUs (Hall of Fame) also bid legally and finish the draft", () => {
  const tiers: CpuDifficulty[] = ["hall-of-fame", "rookie", "starter", "pro"];
  const { s, bids } = playGroup("group-hof", tiers);
  assert.ok(s.done);
  assert.ok(bids.some((b) => b.seat === 0));
  for (const b of bids) {
    if (b.action.passed) continue;
    assert.ok(Number.isInteger(b.action.amount) && b.action.amount >= 0 && b.action.amount <= b.budget);
  }
  for (const seat of s.seats) assert.ok(seat.roster.every(Boolean));
});

test("A Legend's look-ahead bid on the first player is legal", () => {
  const s = withSeed("group-legend", () =>
    startGroupRounds(createGroupDraft(CATEGORY as GroupState["category"], P, seats(4))),
  );
  const a = groupBrainBid(s, 0, "legend");
  if (!a.passed) assert.ok(Number.isInteger(a.amount) && a.amount >= 0 && a.amount <= s.seats[0].budget);
});

test("A broke seat bids $0, and nobody bids once the draft is over", () => {
  const start = withSeed("group-broke", () =>
    startGroupRounds(createGroupDraft(CATEGORY as GroupState["category"], P, seats(4))),
  );
  const broke = { ...start, seats: start.seats.map((x, i) => (i === 2 ? { ...x, budget: 0 } : x)) };
  for (const tier of ["rookie", "superstar"] as CpuDifficulty[]) {
    assert.deepEqual(groupBrainBid(broke, 2, tier), { passed: false, amount: 0 });
  }
  const { s: done } = playGroup("group-broke-end", ["rookie", "rookie", "rookie"]);
  assert.deepEqual(groupBrainBid(done, 0, "superstar"), { passed: true, amount: 0 });
  assert.deepEqual(classicGroupBid(done, 0, "superstar"), { passed: true, amount: 0 });
});

test("The tested group bid never puts more than about two spots' worth into one player before its last spot", () => {
  const start = withSeed("group-cap", () =>
    startGroupRounds(createGroupDraft(CATEGORY as GroupState["category"], P, seats(8))),
  );
  let checked = 0;
  for (let k = 0; k < 8; k++) {
    for (const tier of ["starter", "superstar", "legend"] as CpuDifficulty[]) {
      const a = classicGroupBid(start, k, tier);
      if (a.passed) continue;
      checked++;
      const slots = groupOpenSlots(start, k);
      assert.ok(slots > 1);
      assert.ok(a.amount <= start.seats[k].budget);
      assert.ok(a.amount <= Math.ceil((start.seats[k].budget / slots) * 2.2), `$${a.amount} with ${slots} spots`);
    }
  }
  assert.ok(checked > 0);
});

test("A group seat's value is a chance between 0 and 1, and the table's values average one half", () => {
  const { s } = playGroup("group-value", ["rookie", "superstar", "pro", "all-star", "starter", "rookie"]);
  const values = s.seats.map((_, i) => groupSeatValue(s, i));
  for (const v of values) assert.ok(v >= 0 && v <= 1);
  const avg = values.reduce((a, b) => a + b, 0) / values.length;
  assert.ok(Math.abs(avg - 0.5) < 1e-9, `average ${avg}`);
});

test("The same group draft state always gets the same CPU bid, whatever seed is set around it", () => {
  const s = withSeed("group-det", () =>
    startGroupRounds(createGroupDraft(CATEGORY as GroupState["category"], P, seats(8))),
  );
  for (const tier of ["rookie", "starter", "superstar"] as CpuDifficulty[]) {
    for (const seat of groupBidders(s)) {
      const a = groupBrainBid(s, seat, tier);
      assert.deepEqual(
        withSeed("unrelated", () => groupBrainBid(s, seat, tier)),
        a,
      );
    }
  }
});

test("A seeded group draft plays out the same way twice", () => {
  const tiers: CpuDifficulty[] = ["hall-of-fame", "rookie", "superstar", "pro"];
  const a = playGroup("group-twice", tiers);
  const b = playGroup("group-twice", tiers);
  assert.deepEqual(b.s, a.s);
  assert.deepEqual(b.bids, a.bids);
});

test("Superstar group CPUs build better teams than Rookies over many seeded drafts", () => {
  let rookie = 0;
  let superstar = 0;
  const drafts = 12;
  for (let k = 0; k < drafts; k++) {
    // Alternate which seats each level gets so seat order can't decide it.
    const tiers = Array.from({ length: 8 }, (_, i) => ((i + k) % 2 ? "rookie" : "superstar")) as CpuDifficulty[];
    const { s } = playGroup(`group-strength-${k}`, tiers);
    tiers.forEach((t, i) => {
      const v = groupSeatValue(s, i);
      if (t === "rookie") rookie += v;
      else superstar += v;
    });
  }
  const per = drafts * 4;
  assert.ok(superstar / per > rookie / per + 0.05, `superstar ${superstar / per}, rookie ${rookie / per}`);
});
