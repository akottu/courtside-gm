/** xfactorSeries: the series for a finished X-Factor draft, with each player's trait rolled every game. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { simulateBlacktopSeries } from "@/domain/modes/blacktop";
import { designateStars, simulateGmSeries } from "@/domain/modes/fullGm";
import { xfactorSeries } from "@/domain/modes/xfactorSeries";
import type { DraftState } from "@/domain/draft/draft";
import { withSeed } from "@/domain/rng";
import { SERIES_GAMES, WINS_TO_TAKE_SERIES, simulateSeries } from "@/domain/simulation/simulation";
import {
  NO_CHEM,
  OPPONENT,
  entry,
  finishedDraft,
  gmTeam,
  madeUpPlayer,
  namedRoster,
  rosterOf,
  seeds,
  traitsFor,
} from "../../helpers/draft";

const SEEDS = seeds("xf-seed", 120);
const user = () => namedRoster(...NO_CHEM);
const cpu = () => namedRoster(...OPPONENT);

/** Two evenly matched fives (every player 80, in position, no chemistry): the user wins about half (0.53). */
const evenFive = () => rosterOf(["PG", "SG", "SF", "PF", "C"].map((pos) => madeUpPlayer(80, [pos])));

/** The user's share of series won over the 120 fixed seeds. */
function userWinRate(state: DraftState): number {
  return SEEDS.filter((s) => withSeed(s, () => xfactorSeries(state, "xf")).winner === "user").length / SEEDS.length;
}

// ── Happy ────────────────────────────────────────────────────────────

test("an X-Factor series ends when a side reaches four wins, within seven games, with one event list per game", () => {
  const u = user();
  const c = cpu();
  const state = finishedDraft(u, c, { traits: { ...traitsFor(u, "wild-card", 50), ...traitsFor(c, "hot-hand", 30) } });
  for (const s of SEEDS.slice(0, 40)) {
    const r = withSeed(s, () => xfactorSeries(state, "xf"));
    assert.ok(r.games.length >= WINS_TO_TAKE_SERIES && r.games.length <= SERIES_GAMES);
    assert.equal(r.userWins, r.games.filter((g) => g.userWin).length);
    assert.equal(r.userWins + r.cpuWins, r.games.length);
    assert.equal(Math.max(r.userWins, r.cpuWins), WINS_TO_TAKE_SERIES);
    assert.equal(r.games[r.games.length - 1].userWin, r.winner === "user", "the last game decides it");
    assert.equal(r.winner, r.userWins === WINS_TO_TAKE_SERIES ? "user" : "cpu");
    r.games.forEach((g, i) => {
      assert.equal(g.game, i + 1);
      assert.equal(g.userWin, g.userScore > g.cpuScore);
    });
    assert.equal(r.xfactor?.length, r.games.length);
  }
});

test("the same seed plays the same X-Factor series", () => {
  const u = user();
  const c = cpu();
  const state = finishedDraft(u, c, {
    traits: { ...traitsFor(u, "wild-card", 50), ...traitsFor(c, "cold-streak", 40) },
  });
  assert.deepEqual(
    withSeed("same", () => xfactorSeries(state, "xf")),
    withSeed("same", () => xfactorSeries(state, "xf")),
  );
});

test("one player's buff that always fires (Hot Hand, +10) wins an even matchup clearly more often", () => {
  const u = evenFive();
  const c = evenFive();
  const baseline = userWinRate(finishedDraft(u, c, { traits: {} }));
  const buffed = userWinRate(finishedDraft(u, c, { traits: traitsFor(u.slice(0, 1), "hot-hand", 100) }));
  assert.ok(buffed >= baseline + 0.15, `buffed ${buffed} vs baseline ${baseline}`);
});

test("a trait that always fires shows up in every game's events, on its own side", () => {
  const u = user();
  const r = withSeed("events", () =>
    xfactorSeries(finishedDraft(u, cpu(), { traits: traitsFor(u, "hot-hand", 100) }), "xf"),
  );
  for (const events of r.xfactor!) {
    assert.equal(events.length, 5);
    assert.ok(events.every((e) => e.side === "user" && e.trait === "hot-hand"));
  }
});

test("a Cold Streak that always fires alternates: fresh, still cold (carried), fresh again", () => {
  const u = user();
  const r = withSeed("cold", () =>
    xfactorSeries(finishedDraft(u, cpu(), { traits: traitsFor(u.slice(0, 1), "cold-streak", 100) }), "xf"),
  );
  const effects = r.xfactor!.map((events) => events.map((e) => e.effect));
  assert.deepEqual(
    effects,
    effects.map((_, i) => [i % 2 === 0 ? "−6" : "−6, still cold"]),
  );
});

test("a game-specific trait fires only in its games (Slow Starter: Games 1 and 2)", () => {
  const u = user();
  const r = withSeed("slow", () =>
    xfactorSeries(finishedDraft(u, cpu(), { traits: traitsFor(u, "slow-starter", 100) }), "xf"),
  );
  r.xfactor!.forEach((events, i) => assert.equal(events.length, i < 2 ? 5 : 0, `game ${i + 1}`));
});

test("an X-Factor Blacktop series is a single game on a neutral court, and the result says who won it", () => {
  const u = namedRoster("Stephen Curry", "Kevin Durant", "Hakeem Olajuwon");
  const c = namedRoster("Isiah Thomas", "Dominique Wilkins", "Joel Embiid");
  const state = finishedDraft(u, c, { rules: "blacktop", economyBudget: 15, traits: traitsFor(u, "wild-card", 50) });
  let userWon = 0;
  for (const s of SEEDS.slice(0, 40)) {
    const r = withSeed(s, () => xfactorSeries(state, "xf"));
    assert.equal(r.games.length, 1);
    const [g] = r.games;
    assert.equal(g.userWin, g.userScore > g.cpuScore);
    assert.equal(g.userHomeCourt, false);
    assert.equal(r.winner, g.userWin ? "user" : "cpu");
    assert.deepEqual([r.userWins, r.cpuWins], g.userWin ? [1, 0] : [0, 1]);
    assert.equal(r.xfactor?.length, 1);
    if (g.userWin) userWon++;
  }
  assert.ok(userWon > 0 && userWon < 40, `not a fixed outcome: user won ${userWon}/40`);
});

test("when no trait can fire, an X-Factor Blacktop game plays exactly like the plain Blacktop game", () => {
  const u = namedRoster("Stephen Curry", "Kevin Durant", "Hakeem Olajuwon");
  const c = namedRoster("Isiah Thomas", "Dominique Wilkins", "Joel Embiid");
  const state = finishedDraft(u, c, { rules: "blacktop", economyBudget: 15, traits: traitsFor(u, "hot-hand", 0) });
  for (const s of SEEDS.slice(0, 30)) {
    const xf = withSeed(s, () => xfactorSeries(state, "xf"));
    const plain = withSeed(s, () => simulateBlacktopSeries(u, c, state.category, "xf"));
    assert.deepEqual(
      xf.games,
      plain.games.map((g) => ({ ...g, userHomeCourt: false })),
      s,
    );
  }
});

/** Two Full GM rosters whose stars sit in different slots (user: PF, CPU: PG). */
function gmPair() {
  const u = gmTeam(85);
  u[3] = entry(madeUpPlayer(97, ["PF"]));
  const c = gmTeam(84);
  c[0] = entry(madeUpPlayer(97, ["PG"]));
  return { u, c };
}

test("an X-Factor Full GM series is best of seven and names each side's own Star and Co-Stars", () => {
  const { u, c } = gmPair();
  const state = finishedDraft(u, c, { rules: "full-gm", economyBudget: 100, traits: traitsFor(u, "hot-hand", 30) });
  for (const s of SEEDS.slice(0, 10)) {
    const r = withSeed(s, () => xfactorSeries(state, "xf")) as ReturnType<typeof xfactorSeries> & {
      userStars?: unknown;
      cpuStars?: unknown;
    };
    assert.ok(r.games.length >= WINS_TO_TAKE_SERIES && r.games.length <= SERIES_GAMES);
    assert.equal(Math.max(r.userWins, r.cpuWins), WINS_TO_TAKE_SERIES);
    assert.equal(r.userWins + r.cpuWins, r.games.length);
    assert.equal(r.xfactor?.length, r.games.length);
    assert.deepEqual(r.userStars, designateStars(u));
    assert.deepEqual(r.cpuStars, designateStars(c));
  }
});

test("when no trait can fire, an X-Factor Full GM series plays exactly like the plain Full GM series (same luck curve)", () => {
  const { u, c } = gmPair();
  const state = finishedDraft(u, c, { rules: "full-gm", economyBudget: 100, traits: traitsFor(u, "hot-hand", 0) });
  for (const s of SEEDS.slice(0, 30)) {
    const xf = withSeed(s, () => xfactorSeries(state, "xf"));
    const plain = withSeed(s, () =>
      simulateGmSeries(u, c, "xf", state.category, { user: state.userBudget, cpu: state.cpuBudget }),
    );
    assert.deepEqual(xf.games, plain.games, s);
  }
});

// ── Sad ──────────────────────────────────────────────────────────────

test("one player's nerf that always fires (Crashing Out, −12) loses an even matchup clearly more often", () => {
  const u = evenFive();
  const c = evenFive();
  const baseline = userWinRate(finishedDraft(u, c, { traits: {} }));
  const nerfed = userWinRate(finishedDraft(u, c, { traits: traitsFor(u.slice(0, 1), "crashing-out", 100) }));
  assert.ok(nerfed <= baseline - 0.3, `nerfed ${nerfed} vs baseline ${baseline}`);
});

test("one opponent's Lockdown (−8 on the user's best player) loses the user an even matchup more often", () => {
  const u = evenFive();
  const c = evenFive();
  const baseline = userWinRate(finishedDraft(u, c, { traits: {} }));
  const locked = userWinRate(finishedDraft(u, c, { traits: traitsFor(c.slice(0, 1), "lockdown", 100) }));
  assert.ok(locked <= baseline - 0.15, `locked ${locked} vs baseline ${baseline}`);
});

// ── Invalid / edge input ─────────────────────────────────────────────

test("when no trait can fire, an X-Factor series plays exactly like the plain series", () => {
  const u = user();
  const c = cpu();
  const state = finishedDraft(u, c, { traits: { ...traitsFor(u, "hot-hand", 0), ...traitsFor(c, "crashing-out", 0) } });
  for (const s of SEEDS.slice(0, 20)) {
    const xf = withSeed(s, () => xfactorSeries(state, "sim"));
    const plain = withSeed(s, () => simulateSeries(u, c, "hall-of-fame"));
    assert.deepEqual(xf.games, plain.games);
    assert.equal(xf.winner, plain.winner);
    assert.ok(xf.xfactor!.every((events) => events.length === 0));
  }
});

test("players missing from the trait list have no trait: only the two listed ones fire", () => {
  const u = user();
  const listed = traitsFor(u.slice(0, 2), "hot-hand", 100);
  const r = withSeed("partial", () => xfactorSeries(finishedDraft(u, cpu(), { traits: listed }), "xf"));
  for (const events of r.xfactor!) {
    assert.deepEqual(events.map((e) => e.playerId).sort(), Object.keys(listed).map(Number).sort());
  }
});
