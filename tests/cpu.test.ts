// The CPU bidder (src/domain/cpu/cpu.ts): legal bids, what each level does,
// how it values players, the difficulty helpers and determinism.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CPU_TIER_IDS,
  cpuTierColor,
  DIFFICULTY_LABELS,
  SEALED_STYLES,
  cpuSeatTier,
  generateCpuSealedList,
  getBigRosterCpuBid,
  getCpuBid,
  getCpuBidForEconomy,
  normalizeDifficulty,
  parseDifficulty,
  type CpuDecision,
  type CpuDifficulty,
  type CpuTier,
} from "@/domain/cpu/cpu";
import { BLACKTOP_BUDGET, BLACKTOP_ROSTER_SIZE, blacktopPenalty } from "@/domain/modes/blacktop";
import { GM_BUDGET, GM_POOL_SIZE, GM_ROSTER_SIZE, GM_SLOT_WEIGHTS, gmPenalty } from "@/domain/modes/fullGm";
import { CATEGORIES } from "@/domain/players/categories";
import { getPool } from "@/domain/players/pools";
import {
  createGroupDraft,
  groupCurrentPlayer,
  groupOpenSlots,
  groupOwing,
  groupPlacementOptions,
  groupToPlace,
  placeGroupPick,
  playBracket,
  resolveGroupRound,
  startGroupRounds,
  type GroupState,
} from "@/domain/pvp/groupDraft";
import { random, withSeed } from "@/domain/rng";
import { ROSTER_SIZE, STARTING_BUDGET, type Player, type Roster } from "@/domain/types";
import playersData from "@/content/players.json";

const P = playersData as Player[];
const POOL = getPool("modern-day");
const LEGACY: CpuDifficulty[] = ["easy", "medium", "hard"];
const ALL_DIFFICULTIES: CpuDifficulty[] = [...CPU_TIER_IDS, ...LEGACY];
/** The levels that read your budget (the docs: "budget bullying", "reads your budget"). */
const BUDGET_READERS: CpuTier[] = ["superstar", "hall-of-fame", "legend"];

/** A stand-in player: same id (so the same random draws) whatever the rating. */
const BASE = POOL.find((p) => p.positions[0] === "PG")!;
const withRating = (rating: number, id = 90_000): Player => ({ ...BASE, id, rating });

const emptyRoster = (size = ROSTER_SIZE): Roster => Array(size).fill(null);

/** A roster with `filled` slots taken by pool players (from the end, so the open slots come first). */
function rosterWith(filled: number, pick: (i: number) => Player, size = ROSTER_SIZE): Roster {
  return Array.from({ length: size }, (_, i) =>
    i >= size - filled ? { player: pick(i), paid: 1, userBid: 0, cpuBid: 1 } : null,
  );
}

function assertLegal(d: CpuDecision, budget: number, context: string) {
  assert.ok(Number.isInteger(d.amount), `whole dollars: ${context} → ${d.amount}`);
  assert.ok(d.amount >= 0, `never negative: ${context} → ${d.amount}`);
  assert.ok(d.amount <= Math.max(0, budget), `never over budget: ${context} → ${d.amount}`);
  if (d.passed) assert.equal(d.amount, 0, `a pass bids nothing: ${context}`);
}

/** Each item with its index, for `for (const [i, x] of indexed(xs))`. */
const indexed = <T>(xs: T[]): [number, T][] => xs.map((x, i) => [i, x]);

/** Many varied bidding spots, the same ones every run. */
function scenarios(count: number, tag: string) {
  return withSeed(`cpu-scenarios:${tag}`, () =>
    Array.from({ length: count }, (_, i) => {
      const r = (k: string) => random(`scenario:${i}:${k}`);
      const slotsRemaining = Math.floor(r("slots") * (ROSTER_SIZE + 1)); // 0..5
      const budget = Math.floor(r("budget") * (STARTING_BUDGET + 1)); // 0..25
      const opponentSlotsRemaining = Math.floor(r("oslots") * (ROSTER_SIZE + 1));
      const opponentBudget = Math.floor(r("obudget") * (STARTING_BUDGET + 1));
      const player = POOL[Math.floor(r("player") * POOL.length)];
      const cpuRoster = rosterWith(ROSTER_SIZE - slotsRemaining, (k) => POOL[(i * 7 + k * 13) % POOL.length]);
      const poolAvgRating = r("avg") < 0.2 ? undefined : 70 + r("avgv") * 25;
      const difficulty = ALL_DIFFICULTIES[i % ALL_DIFFICULTIES.length];
      return {
        player,
        budget,
        slotsRemaining,
        opponentSlotsRemaining,
        opponentBudget,
        poolAvgRating,
        cpuRoster,
        category: "modern-day",
        difficulty,
      };
    }),
  );
}

// ── Legality ────────────────────────────────────────────────────────────

test("a CPU bid is always whole dollars, never negative and never more than the CPU has", () => {
  for (const [i, s] of indexed(scenarios(3000, "legal"))) {
    const d = withSeed(`legal:${i}`, () => getCpuBid(s));
    assertLegal(d, s.budget, `${s.difficulty} $${s.budget}/${s.slotsRemaining} slots, ${s.player.rating}`);
  }
});

test("a CPU with a full roster passes, and a broke CPU with open slots bids $0 instead of passing", () => {
  // The draft engine treats a broke side as bidding $0 on everyone (it can't pass),
  // and a side with no open slot isn't bidding at all.
  for (const [i, s] of indexed(scenarios(800, "edges"))) {
    const full = withSeed(`full:${i}`, () => getCpuBid({ ...s, slotsRemaining: 0, budget: 10 }));
    assert.deepEqual(full, { passed: true, amount: 0 });
    const broke = withSeed(`broke:${i}`, () =>
      getCpuBid({ ...s, slotsRemaining: Math.max(1, s.slotsRemaining), budget: 0 }),
    );
    assert.deepEqual(broke, { passed: false, amount: 0 });
  }
});

test("Starter and every level above it never pass on their last open slot", () => {
  for (const difficulty of CPU_TIER_IDS.slice(CPU_TIER_IDS.indexOf("starter"))) {
    for (let k = 0; k < 150; k++) {
      for (const rating of [62, 72, 78, 85, 95]) {
        const d = withSeed(`last:${k}`, () =>
          getCpuBid({
            player: withRating(rating),
            budget: 1 + (k % 10),
            slotsRemaining: 1,
            opponentBudget: 5,
            opponentSlotsRemaining: 1,
            poolAvgRating: 88,
            difficulty,
          }),
        );
        assert.equal(d.passed, false, `${difficulty} passed on a ${rating} for its last slot`);
      }
    }
  }
});

test("bids in other economies (Blacktop, Full GM) are legal for that economy", () => {
  const economies = [
    { startingBudget: BLACKTOP_BUDGET, rosterSize: BLACKTOP_ROSTER_SIZE, slotPenalty: blacktopPenalty },
    { startingBudget: GM_BUDGET, rosterSize: GM_ROSTER_SIZE, slotPenalty: gmPenalty },
  ];
  for (const { slotPenalty, ...economy } of economies) {
    for (let i = 0; i < 600; i++) {
      const s = withSeed(`econ:${economy.rosterSize}:${i}`, () => {
        const r = (k: string) => random(`econ:${k}`);
        const slotsRemaining = Math.floor(r("slots") * (economy.rosterSize + 1));
        return {
          player: POOL[Math.floor(r("p") * POOL.length)],
          budget: Math.floor(r("b") * (economy.startingBudget + 1)),
          slotsRemaining,
          opponentSlotsRemaining: Math.floor(r("os") * (economy.rosterSize + 1)),
          opponentBudget: Math.floor(r("ob") * (economy.startingBudget + 1)),
          poolAvgRating: 84,
          cpuRoster: rosterWith(economy.rosterSize - slotsRemaining, (k) => POOL[k], economy.rosterSize),
          difficulty: ALL_DIFFICULTIES[i % ALL_DIFFICULTIES.length],
          slotPenalty,
        };
      });
      const d = withSeed(`econ-bid:${economy.rosterSize}:${i}`, () => getCpuBidForEconomy(s, economy));
      assertLegal(d, s.budget, `${economy.rosterSize}-man ${s.difficulty} $${s.budget}`);
      if (s.slotsRemaining <= 0) assert.equal(d.passed, true);
    }
  }
});

test("a standard-economy bid is the same as the plain standard bid", () => {
  for (const [i, s] of indexed(scenarios(300, "std-econ"))) {
    const plain = withSeed(`se:${i}`, () => getCpuBid(s));
    assert.deepEqual(
      withSeed(`se:${i}`, () => getCpuBidForEconomy(s)),
      plain,
    );
    assert.deepEqual(
      withSeed(`se:${i}`, () => getCpuBidForEconomy(s, { startingBudget: STARTING_BUDGET, rosterSize: ROSTER_SIZE })),
      plain,
    );
  }
});

// ── Levels ──────────────────────────────────────────────────────────────

test("the budget-reading levels never pay more than $1 over what the opponent has left", () => {
  for (const [i, s] of indexed(scenarios(2000, "reads"))) {
    for (const difficulty of [...BUDGET_READERS, "hard" as const]) {
      const d = withSeed(`reads:${i}`, () => getCpuBid({ ...s, difficulty }));
      if (d.passed) continue;
      const most = s.opponentSlotsRemaining <= 0 ? 0 : s.opponentBudget + 1;
      assert.ok(d.amount <= most, `${difficulty} bid $${d.amount} against $${s.opponentBudget}`);
    }
  }
});

test("the budget-reading levels bid $0 once the opponent's roster is full", () => {
  for (const difficulty of BUDGET_READERS) {
    for (let k = 0; k < 100; k++) {
      const d = withSeed(`oppfull:${k}`, () =>
        getCpuBid({
          player: withRating(95),
          budget: 12,
          slotsRemaining: 1,
          opponentBudget: 20,
          opponentSlotsRemaining: 0,
          poolAvgRating: 84,
          difficulty,
        }),
      );
      assert.deepEqual(d, { passed: false, amount: 0 });
    }
  }
});

/** Bids by a level on a player, over many seeds, in an even early-draft spot. Passes count as $0. */
function bidsOn(difficulty: CpuDifficulty, rating: number, seeds = 300, avg = 84) {
  return Array.from({ length: seeds }, (_, k) =>
    withSeed(`spot:${k}`, () =>
      getCpuBid({
        player: withRating(rating),
        budget: STARTING_BUDGET,
        slotsRemaining: ROSTER_SIZE,
        opponentBudget: STARTING_BUDGET,
        opponentSlotsRemaining: ROSTER_SIZE,
        poolAvgRating: avg,
        cpuRoster: emptyRoster(),
        difficulty,
      }),
    ),
  );
}
const mean = (ds: CpuDecision[]) => ds.reduce((sum, d) => sum + d.amount, 0) / ds.length;
const passRate = (ds: CpuDecision[]) => ds.filter((d) => d.passed).length / ds.length;

test("Rookie sometimes passes on stars; Starter and All-Star never pass on anyone rated 80+", () => {
  assert.ok(passRate(bidsOn("rookie", 95)) > 0, "Rookie passes on a star now and then");
  for (const difficulty of ["starter", "all-star"] as const) {
    for (const rating of [80, 85, 90, 95, 99]) {
      assert.equal(passRate(bidsOn(difficulty, rating, 150)), 0, `${difficulty} passed on a ${rating}`);
    }
  }
});

test("Rookie overbids for weak players compared with Starter", () => {
  assert.ok(mean(bidsOn("rookie", 74)) > mean(bidsOn("starter", 74)));
});

test("Pro underbids compared with Starter", () => {
  for (const rating of [80, 85, 90, 95]) {
    assert.ok(mean(bidsOn("pro", rating)) < mean(bidsOn("starter", rating)), `rated ${rating}`);
  }
});

test("All-NBA and up skip players well below the pool average while they have slots to spare", () => {
  for (const difficulty of BUDGET_READERS) {
    for (const rating of [70, 74, 78]) {
      assert.equal(passRate(bidsOn(difficulty, rating, 150, 84)), 1, `${difficulty} bid on a ${rating}`);
    }
  }
});

/**
 * Two CPU levels draft against each other, player by player, on the real
 * round-by-round engine (two seats); returns each side's team rating as the
 * series plays it.
 */
function duel(seed: string, a: CpuDifficulty, b: CpuDifficulty, category: string): GroupState {
  return withSeed(seed, () => {
    const levels = [a, b];
    const members = [
      { userId: "a", name: "A" },
      { userId: "b", name: "B" },
    ];
    let s = startGroupRounds(createGroupDraft(category as GroupState["category"], P, members));
    for (let guard = 0; guard < 300 && !s.done; guard++) {
      for (let seat = 0; seat < 2; seat++) {
        while (groupToPlace(s, seat)) s = placeGroupPick(s, seat, groupPlacementOptions(s, seat)[0]);
      }
      const player = groupCurrentPlayer(s)!;
      const queue = s.queue ?? [];
      const poolAvgRating = queue.reduce((sum, p) => sum + p.rating, 0) / queue.length;
      const actions: Record<number, CpuDecision> = {};
      for (const seat of groupOwing(s)) {
        const other = 1 - seat;
        const d = getCpuBid({
          player,
          budget: s.seats[seat].budget,
          slotsRemaining: groupOpenSlots(s, seat),
          opponentBudget: s.seats[other].budget,
          opponentSlotsRemaining: groupOpenSlots(s, other),
          poolAvgRating,
          cpuRoster: s.seats[seat].roster,
          category: s.category,
          difficulty: levels[seat],
        });
        assertLegal(d, s.seats[seat].budget, `${levels[seat]} in a draft`);
        actions[seat] = d;
      }
      s = resolveGroupRound(s, actions);
    }
    assert.ok(s.done, "the draft finishes");
    return s;
  });
}

/** Share of drafts in which `strong` ends with the higher team rating (sides alternate). */
function strongerShare(weak: CpuTier, strong: CpuTier, games: number): number {
  let wins = 0;
  for (let k = 0; k < games; k++) {
    const swap = k % 2 === 1;
    const s = duel(
      `duel:${weak}:${strong}:${k}`,
      swap ? strong : weak,
      swap ? weak : strong,
      CATEGORIES[k % CATEGORIES.length].id,
    );
    const ratings = withSeed(`duel:${weak}:${strong}:${k}`, () => playBracket(s).teamRatings);
    if (ratings[swap ? 0 : 1] > ratings[swap ? 1 : 0]) wins++;
  }
  return wins / games;
}

test("drafting against each other, a stronger level usually ends with the better team", () => {
  // Measured over 200 drafts (Dec 2 2026, pools of season versions, whose ratings
  // bunch higher, so stronger levels' edge is a little smaller): Rookie v Legend 80%,
  // Starter v All-Star 62%, All-Star v All-NBA 86%. The bars leave room.
  // These 100 seeded drafts per pair: 80%, 60% and 86% (24 was too few: Starter v
  // All-Star swung to 46%).
  const GAMES = 100;
  const pairs: [CpuTier, CpuTier, number][] = [
    ["rookie", "legend", 0.7],
    ["starter", "all-star", 0.5],
    ["all-star", "superstar", 0.75],
  ];
  for (const [weak, strong, bar] of pairs) {
    const share = strongerShare(weak, strong, GAMES);
    assert.ok(share > bar, `${strong} beat ${weak} in only ${(share * 100).toFixed(0)}% of drafts`);
  }
});

// ── Valuation ───────────────────────────────────────────────────────────

test("every level bids more, on average, for a clearly better player in the same spot", () => {
  for (const difficulty of CPU_TIER_IDS) {
    const star = mean(bidsOn(difficulty, 95));
    const scrub = mean(bidsOn(difficulty, 72));
    assert.ok(star > scrub, `${difficulty}: $${star.toFixed(2)} for a 95 vs $${scrub.toFixed(2)} for a 72`);
  }
});

test("Rookie through All-Star never spend the whole budget on the first player", () => {
  for (const difficulty of ["rookie", "pro", "starter", "all-star"] as const) {
    for (const rating of [72, 80, 88, 93, 99]) {
      for (const d of bidsOn(difficulty, rating, 200)) {
        assert.ok(d.amount < STARTING_BUDGET, `${difficulty} bid $${d.amount} of $${STARTING_BUDGET} on a ${rating}`);
      }
    }
  }
});

test("a player who would form chemistry with the roster is worth more to the CPU", () => {
  // Same player, same seed; the only difference is a teammate already on the roster.
  const star = POOL.find(
    (p) => p.rating >= 85 && p.rating < 92 && POOL.some((q) => q.id !== p.id && q.teams[0] === p.teams[0]),
  )!;
  const mate = POOL.find((q) => q.id !== star.id && q.teams[0] === star.teams[0])!;
  const stranger = POOL.find((q) => !q.teams.some((t) => star.teams.includes(t)))!;
  let higher = 0;
  let lower = 0;
  for (let k = 0; k < 200; k++) {
    const bid = (other: Player) =>
      withSeed(
        `chem:${k}`,
        () =>
          getCpuBid({
            player: star,
            budget: 20,
            slotsRemaining: 4,
            opponentBudget: 20,
            opponentSlotsRemaining: 4,
            poolAvgRating: 84,
            cpuRoster: [null, null, null, null, { player: other, paid: 5, userBid: 0, cpuBid: 5 }],
            category: "modern-day",
            difficulty: "starter",
          }).amount,
      );
    const a = bid(mate);
    const b = bid(stranger);
    if (a > b) higher++;
    if (a < b) lower++;
  }
  assert.ok(higher > 0 && lower === 0, `with a teammate: higher ${higher}, lower ${lower}`);
});

// ── Big rosters (Full GM) ───────────────────────────────────────────────

/** A Full GM draft's pool for seed k, drawn once. */
const bigPools = new Map<number, Player[]>();

/** A Full GM bidding spot for seed k: the CPU and its opponent have each drafted 13 - slots players. */
function bigRosterSpot(
  k: number,
  difficulty: CpuDifficulty,
  overrides: Partial<{ slots: number; budget: number; opp: number; rating: number }> = {},
) {
  return withSeed(`big:${k}`, () => {
    let remaining = bigPools.get(k);
    if (!remaining) {
      const key = new Map(POOL.map((p) => [p.id, random(`big:sh:${p.id}`)]));
      remaining = [...POOL].sort((a, b) => key.get(a.id)! - key.get(b.id)!).slice(0, GM_POOL_SIZE);
      bigPools.set(k, remaining);
    }
    const slots = overrides.slots ?? GM_ROSTER_SIZE;
    const filled = GM_ROSTER_SIZE - slots;
    const player =
      overrides.rating === undefined ? remaining[filled] : { ...remaining[filled], rating: overrides.rating };
    const cpuRoster = rosterWith(filled, (i) => remaining[i - (GM_ROSTER_SIZE - filled)], GM_ROSTER_SIZE);
    const left = remaining.slice(filled * 2);
    if (!left.some((p) => p.id === player.id)) left.unshift(player);
    return getBigRosterCpuBid(
      {
        player,
        budget: overrides.budget ?? GM_BUDGET,
        slotsRemaining: slots,
        opponentBudget: overrides.opp ?? GM_BUDGET,
        opponentSlotsRemaining: Math.max(1, slots),
        cpuRoster,
        difficulty,
      },
      { slotWeights: GM_SLOT_WEIGHTS, remaining: left.map((p) => (p.id === player.id ? player : p)) },
    );
  });
}

test("big-roster bids are legal; Rookie and Pro never pass, Starter and up skip the weakest players early", () => {
  for (const difficulty of ["starter", "all-star", "superstar", "hall-of-fame", "legend", "medium", "hard"] as const) {
    for (let k = 0; k < 10; k++) {
      assert.deepEqual(bigRosterSpot(k, difficulty, { rating: 40 }), { passed: true, amount: 0 }, difficulty);
    }
  }
  for (const difficulty of ALL_DIFFICULTIES) {
    for (let k = 0; k < 60; k++) {
      const slots = 1 + (k % GM_ROSTER_SIZE);
      const budget = (k * 17) % (GM_BUDGET + 1);
      const d = bigRosterSpot(k, difficulty, { slots, budget, opp: (k * 31) % (GM_BUDGET + 1) });
      assertLegal(d, budget, `${difficulty} ${slots} slots $${budget}`);
      if (difficulty === "rookie" || difficulty === "pro" || difficulty === "easy") assert.equal(d.passed, false);
    }
  }
  assert.deepEqual(bigRosterSpot(0, "starter", { slots: 0 }), { passed: true, amount: 0 });
  assert.deepEqual(bigRosterSpot(0, "starter", { budget: 0 }), { passed: false, amount: 0 });
});

test("big-roster CPU: never more than $1 against a broke opponent, never over the opponent's budget + $1 at the top levels", () => {
  for (let k = 0; k < 80; k++) {
    for (const difficulty of ALL_DIFFICULTIES) {
      const slots = 1 + (k % GM_ROSTER_SIZE);
      const broke = bigRosterSpot(k, difficulty, { slots, opp: 0 });
      assert.ok(broke.amount <= 1, `${difficulty} paid $${broke.amount} against a broke opponent`);
    }
    for (const difficulty of [...BUDGET_READERS, "hard" as const]) {
      const opp = k % 20;
      const d = bigRosterSpot(k, difficulty, { slots: 1 + (k % GM_ROSTER_SIZE), opp });
      assert.ok(d.amount <= opp + 1, `${difficulty} paid $${d.amount} against $${opp}`);
    }
  }
});

test("big-roster CPU spends what it needs to win its last open slot", () => {
  for (const difficulty of CPU_TIER_IDS) {
    for (let k = 0; k < 40; k++) {
      const budget = 5 + (k % 30);
      const opp = k % 40;
      const d = bigRosterSpot(k, difficulty, { slots: 1, budget, opp });
      assert.equal(d.passed, false);
      const enough = Math.min(budget, opp + 1);
      assert.ok(d.amount >= enough, `${difficulty} bid $${d.amount} with $${budget} vs $${opp}`);
      // The budget-reading levels pay exactly that and no more.
      if (BUDGET_READERS.includes(difficulty)) assert.equal(d.amount, enough);
    }
  }
});

test("big-roster CPU bids more, on average, for a clearly better player", () => {
  for (const difficulty of CPU_TIER_IDS) {
    let star = 0;
    let scrub = 0;
    for (let k = 0; k < 120; k++) {
      star += bigRosterSpot(k, difficulty, { rating: 99 }).amount;
      scrub += bigRosterSpot(k, difficulty, { rating: 60 }).amount;
    }
    assert.ok(star > scrub, `${difficulty}: ${star} vs ${scrub}`);
  }
});

// ── Sealed lists ────────────────────────────────────────────────────────

test("every level's sealed list has one legal line per pool player", () => {
  for (let k = 0; k < 20; k++) {
    withSeed(`sealed:${k}`, () => {
      const members = Array.from({ length: 4 }, (_, i) => ({ userId: `u${i}`, name: `GM ${i}` }));
      const state = createGroupDraft(CATEGORIES[k % CATEGORIES.length].id, P, members);
      for (const difficulty of ALL_DIFFICULTIES) {
        const list = generateCpuSealedList(state, k % 4, difficulty);
        assert.deepEqual(
          list.map((l) => l.player_id),
          state.pool.map((p) => p.id),
        );
        for (const line of list) {
          assert.ok(Number.isInteger(line.amount) && line.amount >= 0 && line.amount <= STARTING_BUDGET);
          if (line.passed) assert.equal(line.amount, 0);
        }
      }
    });
  }
  assert.deepEqual(Object.keys(SEALED_STYLES).sort(), [...CPU_TIER_IDS].sort());
});

// ── Helpers ─────────────────────────────────────────────────────────────

test("parseDifficulty accepts every level id and falls back on anything missing or unknown", () => {
  for (const id of CPU_TIER_IDS) assert.equal(parseDifficulty(id, "rookie"), id);
  for (const bad of [null, undefined, "", "LEGEND", "godlike", "superstar "]) {
    assert.equal(parseDifficulty(bad, "pro"), "pro");
    assert.equal(parseDifficulty(bad, "legend"), "legend");
  }
});

test("normalizeDifficulty keeps every level and maps the old easy/medium/hard to Pro/Starter/All-NBA", () => {
  for (const id of CPU_TIER_IDS) assert.equal(normalizeDifficulty(id), id);
  assert.equal(normalizeDifficulty("easy"), "pro");
  assert.equal(normalizeDifficulty("medium"), "starter");
  assert.equal(normalizeDifficulty("hard"), "superstar");
});

test("the old easy/medium/hard ids bid exactly like the levels they map to", () => {
  for (const [i, s] of indexed(scenarios(600, "legacy"))) {
    for (const old of LEGACY) {
      const a = withSeed(`legacy:${i}`, () => getCpuBid({ ...s, difficulty: old }));
      const b = withSeed(`legacy:${i}`, () => getCpuBid({ ...s, difficulty: normalizeDifficulty(old) }));
      assert.deepEqual(a, b, old);
    }
    // No difficulty given plays as Starter.
    const none = withSeed(`legacy:${i}`, () => getCpuBid({ ...s, difficulty: undefined }));
    const starter = withSeed(`legacy:${i}`, () => getCpuBid({ ...s, difficulty: "starter" }));
    assert.deepEqual(none, starter);
  }
});

test("every level and old id has a distinct label and a color", () => {
  const labels = CPU_TIER_IDS.map((id) => DIFFICULTY_LABELS[id]);
  for (const label of labels) assert.ok(label && label.trim().length > 0);
  assert.equal(new Set(labels).size, CPU_TIER_IDS.length);
  for (const id of ALL_DIFFICULTIES) {
    assert.ok(DIFFICULTY_LABELS[id], `label for ${id}`);
    assert.match(cpuTierColor(id), /^#[0-9a-f]{6}$/, `color for ${id}`);
    assert.notEqual(cpuTierColor(id), cpuTierColor("unknown"), `${id} has its own color`);
  }
});

test("a CPU seat id names its level; an unknown seat id plays as Starter", () => {
  for (const id of CPU_TIER_IDS) assert.equal(cpuSeatTier(`cpu-${id}-abc`), id);
  assert.equal(cpuSeatTier("cpu-banana-abc"), "starter");
  assert.equal(cpuSeatTier("user-123"), "starter");
  assert.equal(cpuSeatTier(""), "starter");
});

// ── Determinism ─────────────────────────────────────────────────────────

test("the same seed gives the same bids, and the same whole draft", () => {
  for (const [i, s] of indexed(scenarios(500, "det"))) {
    assert.deepEqual(
      withSeed(`det:${i}`, () => getCpuBid(s)),
      withSeed(`det:${i}`, () => getCpuBid(s)),
    );
  }
  for (const [a, b] of [
    ["rookie", "legend"],
    ["starter", "hall-of-fame"],
  ] as const) {
    const first = duel(`det-duel:${a}`, a, b, "modern-day");
    const again = duel(`det-duel:${a}`, a, b, "modern-day");
    assert.deepEqual(again, first);
  }
});
