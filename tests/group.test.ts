import assert from "node:assert/strict";
import { test } from "node:test";
import playersData from "@/content/players.json";
import { CATEGORIES } from "@/domain/players/categories";
import {
  allPassList,
  bracketPlaces,
  createGroupDraft,
  groupRatingChanges,
  maxGroupSize,
  playBracket,
  resolveGroupDraft,
  resolveGroupRound,
  startGroupRounds,
  groupCurrentPlayer,
  groupOwing,
  groupPlacementOptions,
  groupToPlace,
  placeGroupPick,
  validateGroupList,
  type GroupLine,
  type GroupState,
} from "@/domain/pvp/groupDraft";
import { withSeed } from "@/domain/rng";
import { CPU_TIER_IDS, cpuSeatTier, generateCpuSealedList } from "@/domain/cpu/cpu";
import { STARTING_BUDGET, type Player } from "@/domain/types";

const P = playersData as Player[];
const members = (n: number) => Array.from({ length: n }, (_, i) => ({ userId: `u${i}`, name: `GM ${i}` }));
const seeded = withSeed;
const listFor = (state: GroupState, seat: number, f: (rating: number, i: number) => number | "pass"): GroupLine[] =>
  state.pool.map((p, i) => {
    const v = f(p.rating, i);
    return v === "pass" ? { player_id: p.id, passed: true, amount: 0 } : { player_id: p.id, passed: false, amount: v };
  });

function play(
  seed: string,
  category: string,
  n: number,
  style: (seat: number) => (r: number, i: number) => number | "pass",
) {
  return seeded(seed, () => {
    const start = createGroupDraft(category as any, P, members(n));
    const lists = start.seats.map((_, seat) => listFor(start, seat, style(seat)));
    const end = resolveGroupDraft(start, lists);
    return { start, end, results: playBracket(end) };
  });
}

const styles = [
  (seat: number) => (r: number, i: number) =>
    (i + seat) % 5 === 0 ? "pass" : Math.max(0, Math.floor(r / 12) - ((i + seat) % 4)),
  (seat: number) => (r: number, i: number) => (seat % 2 ? Math.floor(r / 20) : i < 3 ? 9 : "pass"),
  () => () => 1, // everyone bids $1 on everything: ties everywhere
  () => () => "pass" as const, // everyone passes everything
] as const;

test("every game type supports 8 GMs now that NBA 75 is complete", () => {
  for (const c of CATEGORIES) assert.equal(maxGroupSize(c.id), 8, c.id);
});

test("group drafts finish with legal rosters for 3-8 GMs in every game type", () => {
  for (const c of CATEGORIES) {
    for (let n = 3; n <= 8; n++) {
      for (let k = 0; k < styles.length; k++) {
        const { start, end, results } = play(`g-${c.id}-${n}-${k}`, c.id, n, styles[k]);
        assert.equal(start.pool.length, n * 5);
        assert.ok(end.done);
        const ids = end.seats.flatMap((s) =>
          s.roster.map((e) => {
            assert.ok(e, "every roster full");
            return e!.player.id;
          }),
        );
        assert.equal(new Set(ids).size, n * 5, "each player drafted exactly once");
        for (const s of end.seats) {
          assert.ok(s.budget >= 0);
          assert.equal(s.roster.reduce((t, e) => t + e!.paid, 0) + s.budget, STARTING_BUDGET);
        }
        // Bracket: one champion, everyone placed, series count = n - 1.
        const played = results.rounds.flat().filter((s) => s.b !== null);
        assert.equal(played.length, n - 1, "a knockout of n teams has n-1 series");
        assert.ok(results.place.every((p) => p >= 1));
        assert.equal(results.place.filter((p) => p === 1).length, 1);
        assert.equal(results.place[results.champion], 1);
      }
    }
  }
});

test("ties go to waiver priority, and the winner drops to the bottom", () => {
  const { start, end } = play("prio", "all-decades", 4, styles[2]);
  const first = end.history[0];
  assert.equal(first.how, "priority");
  assert.equal(first.winner, start.priority[0], "top of the list wins the first tie");
  assert.equal(first.amountPaid, 1);
  const second = end.history[1];
  assert.equal(second.winner, start.priority[1], "next tie goes to the new top of the list");
});

test("everyone passing: back of the line once, then priority takes them for $0", () => {
  const { start, end } = play("allpass", "hall-of-fame", 3, styles[3]);
  const firstPlayer = start.pool[0].id;
  const rounds = end.history.filter((h) => h.player.id === firstPlayer);
  assert.equal(rounds[0].how, "requeued");
  assert.equal(rounds[1].how, "priority");
  assert.equal(rounds[1].amountPaid, 0);
});

test("bracket seeding and byes", () => {
  for (const [n, byes] of [
    [3, 1],
    [4, 0],
    [5, 3],
    [6, 2],
    [7, 1],
    [8, 0],
  ] as const) {
    const { results } = play(`b-${n}`, "all-decades", n, styles[0]);
    const first = results.rounds[0];
    assert.equal(first.filter((s) => s.b === null).length, byes, `${n} GMs -> ${byes} byes`);
    // Byes go to the top seeds.
    const byeSeats = first.filter((s) => s.b === null).map((s) => s.a);
    assert.deepEqual(
      byeSeats.map((s) => results.seeds.indexOf(s)).sort(),
      Array.from({ length: byes }, (_, i) => i),
    );
    // Higher seed is always side a (home court).
    for (const s of results.rounds.flat())
      if (s.b !== null) assert.ok(results.seeds.indexOf(s.a) < results.seeds.indexOf(s.b));
    // Seeds ordered by team rating.
    const r = results.seeds.map((s) => results.teamRatings[s]);
    assert.deepEqual(
      r,
      [...r].sort((x, y) => y - x),
    );
  }
});

test("group matches replay identically from the seed", () => {
  const a = play("replay", "nba-75", 8, styles[0]);
  const b = play("replay", "nba-75", 8, styles[0]);
  assert.deepEqual(a.end, b.end);
  assert.deepEqual(a.results, b.results);
});

test("ratings are zero-sum across the group", () => {
  const { results } = play("elo", "modern-day", 6, styles[0]);
  const changes = groupRatingChanges(results, () => 1000);
  assert.equal(
    changes.reduce((t, c) => t + c, 0),
    0,
  );
  assert.ok(changes[results.champion] > 0);
});

test("lists are validated against the pool", () => {
  const start = seeded("v", () => createGroupDraft("hall-of-fame", P, members(3)));
  const good = listFor(start, 0, () => 2);
  assert.equal(validateGroupList(start, good).length, 15);
  assert.throws(() => validateGroupList(start, good.slice(1)));
  assert.throws(() => validateGroupList(start, [...good.slice(1), good[0], good[0]]));
  assert.throws(() =>
    validateGroupList(
      start,
      good.map((b, i) => (i ? b : { ...b, amount: 99 })),
    ),
  );
  assert.equal(
    allPassList(start).every((l) => l.passed),
    true,
  );
});

// Plays the same lists one player at a time, the way the server does for a
// round-by-round group: each round, only GMs who owe a bid send one.
function playRounds(
  start: GroupState,
  lists: GroupLine[][],
  skip: (seat: number, round: number) => boolean = () => false,
) {
  let s = startGroupRounds(start);
  for (let guard = 0; guard < 500 && !s.done; guard++) {
    // Winners slot their players before they bid again (last option offered).
    for (let seat = 0; seat < s.seats.length; seat++) {
      while (groupToPlace(s, seat) && !skip(seat, s.history.length)) {
        const options = groupPlacementOptions(s, seat);
        assert.ok(options.length >= 2, "obvious placements happen automatically");
        s = placeGroupPick(s, seat, options[options.length - 1]);
      }
    }
    const player = groupCurrentPlayer(s)!;
    const actions: Record<number, { passed: boolean; amount: number } | undefined> = {};
    for (const seat of groupOwing(s)) {
      if (skip(seat, s.history.length)) continue;
      const line = lists[seat].find((l) => l.player_id === player.id)!;
      actions[seat] =
        line.passed || line.amount > s.seats[seat].budget
          ? { passed: true, amount: 0 }
          : { passed: false, amount: line.amount };
    }
    s = resolveGroupRound(s, actions);
  }
  return s;
}

const strip = (k: string, v: unknown) => (k === "dropped" || k === "timedOut" ? undefined : v);

test("round-by-round groups resolve exactly like the same bids as sealed lists", () => {
  for (const c of CATEGORIES) {
    for (let n = 3; n <= 8; n++) {
      for (let k = 0; k < styles.length; k++) {
        // Same seed for both, so slot tie-breaks draw the same random numbers.
        const run = (how: "sealed" | "rounds") =>
          seeded(`r-${c.id}-${n}-${k}`, () => {
            const start = createGroupDraft(c.id, P, members(n));
            const lists = start.seats.map((_, seat) => listFor(start, seat, styles[k](seat)));
            return how === "sealed" ? resolveGroupDraft(start, lists) : playRounds(start, lists);
          });
        const sealed = run("sealed");
        const rounds = run("rounds");
        assert.ok(rounds.done);
        // Same players, prices and budgets; slots can differ (people pick them).
        const teams = (st: GroupState) =>
          st.seats.map((seat) => ({
            budget: seat.budget,
            pending: seat.pending?.length ?? 0,
            players: seat.roster.map((e) => `${e!.player.id}:${e!.paid}`).sort(),
          }));
        assert.deepEqual(teams(rounds), teams(sealed));
        assert.equal(JSON.stringify(rounds.priority), JSON.stringify(sealed.priority));
        assert.equal(JSON.stringify(rounds.history, strip), JSON.stringify(sealed.history, strip));
      }
    }
  }
});

test("a GM whose clock runs out passes, and the draft still finishes legally", () => {
  seeded("timeouts", () => {
    const start = createGroupDraft("modern-day" as any, P, members(5));
    const lists = start.seats.map((_, seat) => listFor(start, seat, styles[0](seat)));
    // Seat 2 never shows up; seat 4 misses every third round.
    const end = playRounds(start, lists, (seat, round) => seat === 2 || (seat === 4 && round % 3 === 0));
    assert.ok(end.done);
    assert.equal(groupCurrentPlayer(end), null);
    const ids = end.seats.flatMap((s) => s.roster.map((e) => e!.player.id));
    assert.equal(new Set(ids).size, 25);
    const missed = end.history.flatMap((h) => h.bids.filter((b) => b.timedOut));
    assert.ok(missed.some((b) => b.seat === 2) && missed.every((b) => b.passed));
    assert.equal(end.seats[2].budget, STARTING_BUDGET, "a GM who never bid never paid");
  });
});

// Re-recorded on Nov 25 2026 after deliberate changes since Nov 5: new pools
// (more drafts per run), the ratings passes and the seven CPU bidding styles.
// Re-recorded Nov 27 2026: series luck now depends on the players dealt (src/domain/simulation/luck).
// Re-recorded Nov 28 2026: bracket seeds and series now count team chemistry.
// Re-recorded Nov 30 2026: pool players keep their country, so International-pool drafts
// count same-country chemistry (only that pool's results changed; checked per pool).
// Re-recorded Dec 1 2026: every NBA player rated under 65 lifted to 65–69 (data only).
// Re-recorded Dec 2 2026: pool entries carrying another player's id fixed (data only).
// Re-recorded Dec 2 2026 again: non-NBA entries rated under 50 (data only).
// Re-recorded Dec 2 2026, third time: pool entries became season versions (each one's
// season rating, positions and honours; data only).
// Re-recorded Dec 2 2026, fourth time: each season's real jersey number, and jersey pools
// take the season he wore that number (data only).
// Re-recorded Dec 2 2026, fifth time: every pool rebuilt from its rule over every player's
// seasons (data only).
// Re-recorded Dec 2 2026, sixth time: hand-picked pools from their sources, early-era ratings
// discounted, birth countries (data only).
test("sealed group drafts are unchanged by the round-by-round refactor (golden digest)", () => {
  const { execSync } = require("node:child_process") as typeof import("node:child_process");
  const out = execSync("npx tsx tests/groupGolden.ts", { encoding: "utf8" }).trim();
  assert.equal(out, "192 group drafts digest e19737a6e198e49cdec1a519e97e1ecbd5d7783d4870a381738d6fd1dd661449");
});

test("group CPU seats have the seven CPU tiers, and old easy/medium/hard seats still read", () => {
  const uuid = "2f1c6a1e-8d1b-4c39-9a51-3c1f0e2b7d44";
  for (const t of CPU_TIER_IDS) assert.equal(cpuSeatTier(`cpu-${t}-${uuid}`), t);
  assert.equal(cpuSeatTier(`cpu-easy-${uuid}`), "pro");
  assert.equal(cpuSeatTier(`cpu-medium-${uuid}`), "starter");
  assert.equal(cpuSeatTier(`cpu-hard-${uuid}`), "superstar");
});

test("higher CPU tiers do better in sealed group drafts", () => {
  // Rookie, Starter and Legend in one group, many times over, rotating seats.
  const tiers = ["rookie", "starter", "legend"] as const;
  const place = [0, 0, 0];
  const N = 300;
  for (let k = 0; k < N; k++) {
    seeded(`tiers-${k}`, () => {
      const order = tiers.map((_, i) => (i + k) % tiers.length);
      const start = createGroupDraft(CATEGORIES[k % CATEGORIES.length].id, P, members(3));
      const lists = start.seats.map((_, seat) => generateCpuSealedList(start, seat, tiers[order[seat]]));
      for (const l of lists) validateGroupList(start, l);
      const pl = bracketPlaces(playBracket(resolveGroupDraft(start, lists))).place;
      order.forEach((ti, seat) => (place[ti] += pl[seat]));
    });
  }
  assert.ok(place[0] > place[1] && place[1] > place[2], `average places ${place.map((p) => (p / N).toFixed(2))}`);
});
