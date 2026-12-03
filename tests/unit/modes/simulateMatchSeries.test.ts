/** simulateMatchSeries: the series for a finished head-to-head draft, played by its mode's own sim. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { seatGm, simulateGmSeries } from "@/domain/modes/fullGm";
import { expandPackageRoster } from "@/domain/modes/packageDeal";
import { createMatchDraft, simulateMatchSeries, type GameModeId } from "@/domain/modes/modes";
import { withSeed } from "@/domain/rng";
import { SERIES_GAMES, WINS_TO_TAKE_SERIES, simulateSeries } from "@/domain/simulation/simulation";
import { DEFAULT_POOL } from "@/domain/types";
import { rosterOf, traitsFor } from "../../helpers/draft";

test("a Blacktop match is one game on a neutral court", () => {
  const r = withSeed("pvp-bt", () => {
    const d = createMatchDraft("blacktop", DEFAULT_POOL);
    return simulateMatchSeries("blacktop", {
      ...d,
      userRoster: rosterOf(d.pool.slice(0, 3)),
      cpuRoster: rosterOf(d.pool.slice(3, 6)),
    });
  });
  assert.equal(r.games.length, 1);
  assert.equal(r.games[0].userHomeCourt, false);
  assert.equal(r.userWins + r.cpuWins, 1);
});

test("a Full GM match is a best-of-7", () => {
  const r = withSeed("pvp-gm", () => {
    const d = createMatchDraft("full-gm", DEFAULT_POOL);
    return simulateMatchSeries("full-gm", {
      ...d,
      userRoster: seatGm(d.pool.slice(0, 13)),
      cpuRoster: seatGm(d.pool.slice(13)),
    });
  });
  assert.equal(Math.max(r.userWins, r.cpuWins), WINS_TO_TAKE_SERIES);
  assert.ok(r.games.length <= SERIES_GAMES);
});

test("in a Full GM match each side's money left builds its facilities", () => {
  const d = withSeed("pvp-gm-fac", () => createMatchDraft("full-gm", DEFAULT_POOL));
  const user = seatGm(d.pool.slice(0, 13));
  const cpu = seatGm(d.pool.slice(13));
  const played = withSeed("pvp-gm-fac-series", () =>
    simulateMatchSeries("full-gm", { ...d, userRoster: user, cpuRoster: cpu, userBudget: 40, cpuBudget: 0 }),
  );
  const withFacilities = withSeed("pvp-gm-fac-series", () =>
    simulateGmSeries(user, cpu, "pvp-gm", DEFAULT_POOL, { user: 40, cpu: 0 }),
  );
  const without = withSeed("pvp-gm-fac-series", () =>
    simulateGmSeries(user, cpu, "pvp-gm", DEFAULT_POOL, { user: 0, cpu: 0 }),
  );
  assert.deepEqual(played.games, withFacilities.games);
  assert.notDeepEqual(withFacilities.games, without.games, "facilities change this series");
});

test("a Package Deal match is a best-of-7 between each side's best five from its three pairs", () => {
  const d = withSeed("h2h-pkg", () => createMatchDraft("package-deal", DEFAULT_POOL));
  const done = { ...d, userRoster: rosterOf(d.pool.slice(0, 3), 5), cpuRoster: rosterOf(d.pool.slice(3, 6), 5) };
  const mine = expandPackageRoster(done, done.userRoster).roster;
  const theirs = expandPackageRoster(done, done.cpuRoster).roster;
  assert.equal(mine.filter(Boolean).length, 5, "starting state: six players, one cut");
  const series = withSeed("h2h-pkg-series", () => simulateMatchSeries("package-deal", done));
  const direct = withSeed("h2h-pkg-series", () => simulateSeries(mine, theirs, DEFAULT_POOL, "pvp"));
  assert.deepEqual(series, direct);
  assert.equal(Math.max(series.userWins, series.cpuWins), WINS_TO_TAKE_SERIES);
});

test("a Standard match is a best-of-7 with home court", () => {
  const r = withSeed("pvp-std", () => {
    const d = createMatchDraft("standard", DEFAULT_POOL);
    return simulateMatchSeries("standard", {
      ...d,
      userRoster: rosterOf(d.pool.slice(0, 5)),
      cpuRoster: rosterOf(d.pool.slice(5, 10)),
    });
  });
  assert.equal(Math.max(r.userWins, r.cpuWins), WINS_TO_TAKE_SERIES);
  assert.equal(r.games[0].userHomeCourt, true);
  assert.equal(r.xfactor, undefined);
});

test("a draft with X-Factor traits plays the X-Factor series, with each game's trait events", () => {
  const r = withSeed("pvp-xf", () => {
    const d = createMatchDraft("standard", DEFAULT_POOL);
    const user = rosterOf(d.pool.slice(0, 5));
    return simulateMatchSeries("standard", {
      ...d,
      userRoster: user,
      cpuRoster: rosterOf(d.pool.slice(5, 10)),
      xfactor: { traits: traitsFor(user, "hot-hand", 100) },
    });
  });
  assert.equal(r.xfactor?.length, r.games.length);
  assert.ok(r.xfactor!.every((events) => events.length === 5));
});

test("the same seed and draft play the same match", () => {
  const play = () =>
    withSeed("pvp-same", () => {
      const d = createMatchDraft("standard", DEFAULT_POOL);
      return simulateMatchSeries("standard", {
        ...d,
        userRoster: rosterOf(d.pool.slice(0, 5)),
        cpuRoster: rosterOf(d.pool.slice(5, 10)),
      });
    });
  assert.deepEqual(play(), play());
});

// ── Invalid input ────────────────────────────────────────────────────

test("an unknown mode id is played as a Standard match", () => {
  const play = (mode: string) =>
    withSeed("pvp-unknown", () => {
      const d = createMatchDraft("standard", DEFAULT_POOL);
      return simulateMatchSeries(mode as GameModeId, {
        ...d,
        userRoster: rosterOf(d.pool.slice(0, 5)),
        cpuRoster: rosterOf(d.pool.slice(5, 10)),
      });
    });
  assert.deepEqual(play("pickup"), play("standard"));
});
