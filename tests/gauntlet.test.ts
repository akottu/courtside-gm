import assert from "node:assert/strict";
import { test } from "node:test";
import playersData from "@/content/players.json";
import { cpuActionFor, flipPerspective, pickSlotFromOptions, rulesOf, type DraftState } from "@/domain/draft/draft";
import { createGroupDraft, bracketPlaces, playBracket, resolveGroupDraft, allPassList } from "@/domain/pvp/groupDraft";
import {
  applyGauntletMove,
  closeEntry,
  cutRoundsSurvived,
  GAUNTLET_ROUNDS,
  gauntletMoveSeeded,
  gauntletRoundDraft,
  gauntletStandings,
  scoreGauntletRound,
  soloVsCpus,
  tierOf,
  withRound,
  type GauntletEntry,
  type GauntletMove,
  type GauntletRoundLog,
} from "@/domain/pvp/groupGauntlet";
import { isRatedId, placementRatingChanges } from "@/domain/pvp/groupRatings";
import { withSeed } from "@/domain/rng";
import { cutCoins, CUT_ROUND_COINS, CUT_WIN_COINS } from "@/domain/progression/coins";
import type { CpuDifficulty } from "@/domain/cpu/cpu";
import type { Player } from "@/domain/types";

const P = playersData as Player[];
const seeded = withSeed;

/** A GM's decision at a draft state, made the way a CPU of `skill` would from the user's side. */
function decide(s: DraftState, skill: CpuDifficulty): GauntletMove {
  if (s.phase === "placing")
    return { slot: pickSlotFromOptions(s.pendingEntry!.player.positions, s.placementOptions!, rulesOf(s)) };
  const a = cpuActionFor(flipPerspective(s), skill);
  return a.passed ? { pass: true } : { bid: Math.min(s.userBudget, Math.max(0, Math.round(a.amount))) };
}

/**
 * Plays one round the way the server does: every move is its own request,
 * with the round seed set fresh each time. Returns the moves made too.
 */
function playRoundLikeServer(seed: string, round: number, category: string, skill: CpuDifficulty) {
  const spec = { category, difficulty: tierOf(round).difficulty };
  let draft = seeded(seed, () => gauntletRoundDraft(spec));
  const opening = draft;
  const moves: GauntletMove[] = [];
  for (let i = 0; i < 300 && draft.phase !== "done"; i++) {
    const m = seeded(`${seed}:decide:${i}`, () => decide(draft, skill));
    moves.push(m);
    const frames = seeded(seed, () => applyGauntletMove(draft, m));
    draft = frames[frames.length - 1];
  }
  const { series, log } = seeded(seed, () => scoreGauntletRound(draft, round));
  return { opening, draft, series, log, moves };
}

test("a round played one request at a time finishes with full, legal rosters", () => {
  for (let r = 1; r <= GAUNTLET_ROUNDS; r++) {
    for (const skill of ["rookie", "starter", "legend"] as CpuDifficulty[]) {
      const { draft, log } = playRoundLikeServer(`gnt-legal-${r}-${skill}`, r, "modern-day", skill);
      assert.equal(draft.phase, "done");
      assert.ok(draft.userRoster.every(Boolean) && draft.cpuRoster.every(Boolean), `round ${r}: rosters full`);
      assert.ok(draft.userBudget >= 0 && draft.cpuBudget >= 0);
      assert.equal(log.won, log.userWins === 4);
    }
  }
});

test("every GM gets the same pool and the same CPU in a round", () => {
  const seed = "same-round-seed";
  const a = playRoundLikeServer(seed, 4, "all-decades", "starter");
  const b = playRoundLikeServer(seed, 4, "all-decades", "starter");
  // Same decisions → same everything.
  assert.deepEqual(a.draft, b.draft);
  assert.deepEqual(a.series, b.series);
  // A different GM still opens on the same pool, in the same order.
  const c = playRoundLikeServer(seed, 4, "all-decades", "legend");
  assert.deepEqual(
    c.opening.pool.map((p) => p.id),
    a.opening.pool.map((p) => p.id),
  );
  assert.deepEqual(c.opening.currentPlayer?.id, a.opening.currentPlayer?.id);
  // And the CPU answers the same first bid the same way.
  const first = (o: DraftState) => seeded(seed, () => applyGauntletMove(o, { bid: 3 }))[0].reveal;
  assert.deepEqual(first(a.opening), first(c.opening));
});

test("The Cut against CPUs: the browser's move gives the same frames the server gets from its saved copy", () => {
  // The browser plays each move at once; the server plays it again from the draft it saved (JSON).
  const seed = "local-cut";
  let browser = seeded(seed, () => gauntletRoundDraft({ category: "all-decades", difficulty: "starter" }));
  let server = JSON.parse(JSON.stringify(browser)) as DraftState;
  for (let i = 0; i < 300 && browser.phase !== "done"; i++) {
    const m = seeded(`${seed}:decide:${i}`, () => decide(browser, "all-star"));
    const mine = gauntletMoveSeeded(seed, browser, m);
    const theirs = gauntletMoveSeeded(seed, server, m);
    assert.deepEqual(mine, theirs, `move ${i}`);
    browser = mine[mine.length - 1];
    server = JSON.parse(JSON.stringify(theirs[theirs.length - 1])) as DraftState;
  }
  assert.equal(browser.phase, "done");
});

test("only a group where everyone else is a CPU counts as The Cut against CPUs", () => {
  const seat = (cpu: boolean) => ({ cpu });
  assert.equal(soloVsCpus({ players: [seat(false), ...Array.from({ length: 7 }, () => seat(true))] }), true);
  assert.equal(soloVsCpus({ players: [seat(false), seat(false), seat(true)] }), false);
  assert.equal(soloVsCpus({ players: [seat(false)] }), false);
  assert.equal(soloVsCpus(null), false);
});

test("The Cut pays 25 a round survived and 100 more to the last one standing", () => {
  // Eight GMs, seven closed rounds (one a dead-even tie where nobody went out).
  const results = Array.from({ length: 7 }, (_, i) => ({ round: i + 1, out: [], forfeit: false, tie: i === 2 }));
  const g = { elimination: { round: 7, roundHours: 24, randomPools: true, field: 8, results } } as never;
  const seat = (status: GauntletEntry["status"], outRound?: number): GauntletEntry => ({
    userId: "u",
    name: "u",
    cpu: false,
    status,
    inRound: null,
    log: [],
    outRound,
  });
  const winner = seat("cleared");
  const firstOut = seat("out", 1);
  const outInFifth = seat("out", 5);
  assert.equal(cutRoundsSurvived(g, winner), 7);
  assert.equal(cutRoundsSurvived(g, firstOut), 0);
  assert.equal(cutRoundsSurvived(g, outInFifth), 4);
  assert.equal(cutCoins(cutRoundsSurvived(g, winner), true), 7 * CUT_ROUND_COINS + CUT_WIN_COINS);
  assert.equal(cutCoins(cutRoundsSurvived(g, firstOut), false), 0);
  assert.equal(cutCoins(cutRoundsSurvived(g, outInFifth), false), 4 * CUT_ROUND_COINS);
});

test("moves that don't fit the draft are refused", () => {
  const draft = seeded("bad-moves", () => gauntletRoundDraft({ category: "modern-day", difficulty: "rookie" }));
  assert.equal(draft.phase, "bidding");
  assert.throws(() => applyGauntletMove(draft, { bid: draft.userBudget + 1 }));
  assert.throws(() => applyGauntletMove(draft, { bid: 1.5 }));
  assert.throws(() => applyGauntletMove(draft, { bid: -1 }));
  assert.throws(() => applyGauntletMove(draft, { slot: 0 }));
});

const entry = (id: string, logs: Partial<GauntletRoundLog>[], status?: GauntletEntry["status"]): GauntletEntry => {
  let e: GauntletEntry = { userId: id, name: id, cpu: false, status: "playing", inRound: null, log: [] };
  logs.forEach((l, i) => {
    e = withRound(e, { round: i + 1, won: true, userWins: 4, cpuWins: 1, gap: 0, ...l });
  });
  return status ? { ...e, status } : e;
};

test("standings: rounds cleared, then games won in the series lost, then the team edge", () => {
  const win = {};
  const players = [
    entry("out-r3-2wins", [win, win, { won: false, userWins: 2, cpuWins: 4, gap: 1 }]),
    entry("out-r3-3wins", [win, win, { won: false, userWins: 3, cpuWins: 4, gap: -5 }]),
    entry("out-r3-2wins-bigger-edge", [win, win, { won: false, userWins: 2, cpuWins: 4, gap: 3 }]),
    entry("out-r5", [win, win, win, win, { won: false, userWins: 0, cpuWins: 4 }]),
    entry(
      "cleared-7-lost-3",
      Array.from({ length: 7 }, (_, i) => (i < 3 ? { cpuWins: 1 } : { cpuWins: 0 })),
    ),
    entry(
      "cleared-7-lost-5",
      Array.from({ length: 7 }, (_, i) => (i < 5 ? { cpuWins: 1 } : { cpuWins: 0 })),
    ),
    closeEntry(entry("timed-out-r3", [win, win])),
  ];
  const order = gauntletStandings(players).map((s) => s.userId);
  assert.deepEqual(order, [
    "cleared-7-lost-3",
    "cleared-7-lost-5",
    "out-r5",
    "out-r3-3wins",
    "out-r3-2wins-bigger-edge",
    "out-r3-2wins",
    "timed-out-r3",
  ]);
  assert.equal(players.find((p) => p.userId === "cleared-7-lost-3")!.status, "cleared");
  // Exact ties share a place.
  const tied = gauntletStandings([
    entry("a", [{ won: false, userWins: 1, cpuWins: 4, gap: 2 }]),
    entry("b", [{ won: false, userWins: 1, cpuWins: 4, gap: 2 }]),
  ]);
  assert.deepEqual(
    tied.map((t) => t.place),
    [1, 1],
  );
});

test("group ratings: humans only, by place, everyone moved a little differently", () => {
  // Two equal humans: a normal 1v1 game (K 64, src/domain/pvp/rating).
  assert.deepEqual(
    placementRatingChanges([
      { rating: 1000, place: 1 },
      { rating: 1000, place: 2 },
    ]),
    [32, -32],
  );
  // Alone (everyone else a CPU): nothing moves.
  assert.deepEqual(placementRatingChanges([{ rating: 1000, place: 3 }]), [0]);
  // A draw moves the lower-rated one up.
  const [lo, hi] = placementRatingChanges([
    { rating: 900, place: 2 },
    { rating: 1100, place: 2 },
  ]);
  assert.ok(lo > 0 && hi < 0);
  // Eight humans, all different ratings: changes roughly balance, first gains most, last loses most.
  const field = [1180, 1000, 1240, 960, 1010, 1090, 900, 1050].map((rating, i) => ({ rating, place: i + 1 }));
  const changes = placementRatingChanges(field);
  assert.ok(Math.abs(changes.reduce((t, c) => t + c, 0)) <= field.length);
  assert.ok(changes[0] > 0 && changes[7] < 0);
  assert.equal(new Set(changes).size, changes.length, "no two GMs moved the same");
  // Beating a stronger field pays more than beating a weaker one.
  const vsStrong = placementRatingChanges([
    { rating: 1000, place: 1 },
    { rating: 1200, place: 2 },
    { rating: 1200, place: 3 },
  ])[0];
  const vsWeak = placementRatingChanges([
    { rating: 1000, place: 1 },
    { rating: 800, place: 2 },
    { rating: 800, place: 3 },
  ])[0];
  assert.ok(vsStrong > vsWeak);
  assert.ok(isRatedId("2f1c6a1e-8d1b-4c39-9a51-3c1f0e2b7d44"));
  assert.ok(!isRatedId("cpu-hard-2f1c6a1e-8d1b-4c39-9a51-3c1f0e2b7d44") && !isRatedId("guest-abc"));
});

test("Playoff Runs work with 2 GMs, and every group gets a full finishing order", () => {
  for (let n = 2; n <= 8; n++) {
    for (let k = 0; k < 6; k++) {
      const { results } = seeded(`places-${n}-${k}`, () => {
        const start = createGroupDraft(
          "all-decades" as never,
          P,
          Array.from({ length: n }, (_, i) => ({ userId: `u${i}`, name: `GM ${i}` })),
        );
        const end = resolveGroupDraft(
          start,
          start.seats.map((_, seat) =>
            seat % 2
              ? allPassList(start)
              : start.pool.map((p, i) => ({ player_id: p.id, passed: false, amount: (i + seat) % 4 })),
          ),
        );
        assert.ok(
          end.seats.every((s) => s.roster.every(Boolean)),
          `${n} GMs: legal rosters`,
        );
        return { results: playBracket(end) };
      });
      const { place } = bracketPlaces(results);
      assert.equal(place[results.champion], 1);
      assert.equal(place.filter((p) => p === 1).length, 1);
      // Never better than the bracket says: a semifinal loser can't finish above the runner-up.
      for (let s = 0; s < n; s++)
        for (let t = 0; t < n; t++) if (results.place[s] < results.place[t]) assert.ok(place[s] < place[t]);
      assert.ok(place.every((p) => p >= 1 && p <= n));
    }
  }
});

test("Nomination: sides alternate, unsold players wait their turn, drafts finish", async () => {
  const {
    createModeDraft,
    startNomination,
    nominate,
    nominatable,
    cpuNominationFor,
    resolveRound,
    settle,
    flipPerspective,
  } = await import("@/domain/draft/draft");
  const { drawPool } = await import("@/domain/players/pools");
  for (let k = 0; k < 40; k++) {
    seeded(`nom-${k}`, () => {
      let s = startNomination(
        createModeDraft({ category: "all-decades", pool: drawPool("all-decades"), difficulty: "starter" }),
        k % 2 ? "user" : "cpu",
      );
      assert.equal(s.phase, "nominating");
      assert.equal(s.queue.length, 10);
      let expected = s.nomination!.next;
      for (let guard = 0; guard < 200 && s.phase !== "done"; guard++) {
        if (s.phase === "nominating") {
          assert.equal(s.nomination!.next, expected, "nominators alternate");
          const side = s.nomination!.next;
          const pick = side === "cpu" ? cpuNominationFor(s)! : cpuNominationFor(flipPerspective(s))!;
          // A held player can't be picked while anyone else is left.
          for (const id of s.nomination!.hold) {
            if (s.queue.some((p) => !s.nomination!.hold.includes(p.id)))
              assert.ok(!nominatable(s).some((p) => p.id === id));
          }
          s = nominate(s, side, pick.id);
          assert.equal(s.phase, "bidding");
          assert.equal(s.currentPlayer!.id, pick.id);
          expected = side === "user" ? "cpu" : "user";
          // Can't nominate out of turn.
          assert.equal(nominate({ ...s, phase: "nominating" }, side, s.queue[0]?.id ?? -1).phase, "nominating");
        } else if (s.phase === "bidding") {
          // Lots of mutual passes, to exercise the hold.
          const a = guard % 3 === 0 ? { passed: true as const } : { passed: false as const, amount: guard % 4 };
          const b = guard % 3 === 0 ? { passed: true as const } : { passed: false as const, amount: (guard + 1) % 4 };
          const before = s.currentPlayer!.id;
          s = settle(resolveRound(s, a, b));
          if (s.phase === "nominating" && s.history[s.history.length - 1].winner === null)
            assert.ok(s.nomination!.hold.includes(before));
        } else break;
      }
      assert.equal(s.phase, "done");
      assert.ok(s.userRoster.every(Boolean) && s.cpuRoster.every(Boolean));
    });
  }
});

test("X-Factor: every player gets a trait, series are seeded, and traits only move things a little", async () => {
  const { createSoloModeDraft, simulateMatchSeries } = await import("@/domain/modes/modes");
  const { TRAITS } = await import("@/domain/modes/xfactor");
  const { resolveRound, settle, cpuActionFor, flipPerspective } = await import("@/domain/draft/draft");
  let decidedByTraits = 0;
  const n = 150;
  for (let k = 0; k < n; k++) {
    const s = seeded(`xf-test-${k}`, () => {
      let d = createSoloModeDraft("standard", "all-decades", "starter", true);
      const ids = [...d.queue, ...(d.currentPlayer ? [d.currentPlayer] : [])].map((p) => p.id);
      assert.ok(
        ids.every((id) => d.xfactor!.traits[id]),
        "every pool player has a trait",
      );
      for (const t of Object.values(d.xfactor!.traits)) {
        assert.ok(t.chance >= 10 && t.chance <= 50 && t.chance % 5 === 0);
        assert.ok(TRAITS.some((x) => x.id === t.id));
      }
      for (let g = 0; g < 300 && d.phase !== "done"; g++) {
        d =
          d.phase === "bidding"
            ? settle(resolveRound(d, cpuActionFor(flipPerspective(d), "starter"), cpuActionFor(d)))
            : settle(d);
      }
      return d;
    });
    const a = seeded(`xf-series-${k}`, () => simulateMatchSeries("standard", s));
    const b = seeded(`xf-series-${k}`, () => simulateMatchSeries("standard", s));
    assert.deepEqual(a, b, "same seed, same series");
    const plain = seeded(`xf-series-${k}`, () => simulateMatchSeries("standard", { ...s, xfactor: { traits: {} } }));
    if (plain.winner !== a.winner) decidedByTraits++;
    // A carried Cold Streak never carries again.
    a.xfactor!.forEach((g, i) => {
      for (const e of g.filter((x) => x.effect === "−6, still cold")) {
        const prev = a.xfactor![i - 1] ?? [];
        assert.ok(
          prev.some((x) => x.playerId === e.playerId && x.effect === "−6"),
          "a still-cold game follows a fresh one",
        );
      }
    });
  }
  assert.ok(decidedByTraits / n < 0.3, `traits decided ${decidedByTraits} of ${n} series`);
});

// --- Elimination Gauntlet (Nov 25 2026 on) ---

import {
  eliminationStandings,
  eliminationTier,
  resolveEliminationRound,
  type GauntletState,
} from "@/domain/pvp/groupGauntlet";

function field(n: number): GauntletState {
  return {
    rounds: [{ category: "modern-day", difficulty: "rookie" }],
    players: Array.from({ length: n }, (_, i) => ({
      userId: `u${i}`,
      name: `GM ${i}`,
      cpu: false,
      status: "playing" as const,
      inRound: null,
      log: [],
    })),
    deadline: null,
    elimination: { round: 1, roundHours: 24, randomPools: false, field: n, results: [] },
  };
}

function play(g: GauntletState, scores: Record<string, [number, number]>): GauntletState {
  const round = g.elimination!.round;
  return {
    ...g,
    players: g.players.map((p) =>
      scores[p.userId]
        ? {
            ...p,
            log: [
              ...p.log,
              {
                round,
                won: true,
                userWins: 0,
                cpuWins: 0,
                gap: 0,
                score: scores[p.userId][0],
                moneyLeft: scores[p.userId][1],
              },
            ],
          }
        : p,
    ),
  };
}

const opts = (deadlinePassed = false) => ({ now: 0, deadlinePassed, pickPool: () => "all-stars" });

test("elimination: the lowest team score goes out; a round waits for everyone still in", () => {
  let g = field(3);
  g = play(g, { u0: [85, 0], u1: [80, 3] });
  assert.equal(resolveEliminationRound(g, opts()), null, "u2 hasn't played");
  g = play(g, { u2: [90, 1] });
  const r = resolveEliminationRound(g, opts())!;
  assert.deepEqual(r.result.out, ["u1"]);
  assert.equal(r.done, false);
  assert.equal(r.gauntlet.elimination!.round, 2);
  assert.equal(r.gauntlet.players.find((p) => p.userId === "u1")!.status, "out");
});

test("elimination: tied for last, more money left survives; dead even, nobody goes out", () => {
  const money = resolveEliminationRound(play(field(3), { u0: [80, 2], u1: [80, 5], u2: [90, 0] }), opts())!;
  assert.deepEqual(money.result.out, ["u0"]);
  const even = resolveEliminationRound(play(field(3), { u0: [80, 2], u1: [80, 2], u2: [90, 0] }), opts())!;
  assert.deepEqual(even.result.out, []);
  assert.ok(even.result.tie);
  assert.equal(even.gauntlet.players.filter((p) => p.status === "playing").length, 3);
  // The final two dead even: play another round at the same tier.
  const final = resolveEliminationRound(play(field(2), { u0: [88, 1], u1: [88, 1] }), opts())!;
  assert.equal(final.done, false);
  assert.equal(final.gauntlet.rounds[1].difficulty, "legend", "sudden death stays at the final tier");
});

test("elimination: missing the deadline puts you out; everyone missing ends it with no winner", () => {
  const g = play(field(3), { u0: [70, 0] });
  const r = resolveEliminationRound(g, opts(true))!;
  assert.deepEqual(r.result.out.sort(), ["u1", "u2"]);
  assert.ok(r.result.forfeit);
  assert.ok(r.done);
  assert.equal(r.gauntlet.players.find((p) => p.userId === "u0")!.status, "cleared", "the one who played wins");
  const none = resolveEliminationRound(field(2), opts(true))!;
  assert.ok(none.done);
  assert.ok(none.gauntlet.players.every((p) => p.status === "out"));
  assert.deepEqual(
    eliminationStandings(none.gauntlet.players).map((p) => p.place),
    [1, 1],
  );
});

test("elimination: eight GMs take seven rounds, Rookie up to Legend, with a full finishing order", () => {
  let g = field(8);
  const tiers: string[] = [];
  for (let k = 0; k < 20; k++) {
    tiers.push(g.rounds[g.elimination!.round - 1].difficulty);
    const alive = g.players.filter((p) => p.status === "playing");
    g = play(
      g,
      Object.fromEntries(alive.map((p) => [p.userId, [Number(p.userId.slice(1)) + 70, 0] as [number, number]])),
    );
    const r = resolveEliminationRound(g, opts())!;
    g = r.gauntlet;
    if (r.done) break;
  }
  assert.equal(g.elimination!.results.length, 7);
  assert.equal(eliminationTier(8, 8).difficulty, "rookie");
  assert.equal(eliminationTier(2, 8).difficulty, "legend");
  assert.deepEqual(tiers, ["rookie", "pro", "starter", "all-star", "superstar", "hall-of-fame", "legend"]);
  const places = eliminationStandings(g.players);
  assert.deepEqual(
    places.map((p) => p.userId),
    ["u7", "u6", "u5", "u4", "u3", "u2", "u1", "u0"],
  );
  assert.deepEqual(
    places.map((p) => p.place),
    [1, 2, 3, 4, 5, 6, 7, 8],
  );
});
