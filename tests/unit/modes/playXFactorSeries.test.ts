/**
 * playXFactorSeries (src/domain/modes/xfactor.ts): an X-Factor series with
 * the mode's own strength formula and game sim. Each game it rolls the
 * traits, hands the adjusted rosters to `strength`, plays the game with those
 * strengths, and stops when a side has `toWin` wins.
 *
 * `playGame` here is a stand-in that records what it was given and decides
 * each game by a fixed script, so the series logic is what's tested.
 *
 * No sad path: a series sim refuses nothing.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { playXFactorSeries, type PlayerTrait } from "@/domain/modes/xfactor";
import { withSeed } from "@/domain/rng";
import type { Roster } from "@/domain/types";
import { finishedDraft } from "../../helpers/draft";
import { naturalFive } from "../../helpers/coreSim";

const average = (r: Roster) => r.reduce((s, e) => s + (e?.player.rating ?? 0), 0) / r.length;

function series(opts: {
  toWin: number;
  /** Whether the user wins game n. */
  script: (game: number) => boolean;
  traits?: (user: Roster, cpu: Roster) => Record<number, PlayerTrait>;
}) {
  const user = naturalFive(80);
  const cpu = naturalFive(80);
  const state = finishedDraft(user, cpu, { traits: opts.traits?.(user, cpu) ?? {} });
  const played: { game: number; us: number; cs: number }[] = [];
  const r = withSeed("pxs", () =>
    playXFactorSeries({
      state,
      prefix: "pxs",
      toWin: opts.toWin,
      budget: 25,
      moneyLeft: { user: 0, cpu: 0 },
      outOfPosition: () => false,
      strength: average,
      playGame: (us, cs, game) => {
        played.push({ game, us, cs });
        return { userWin: opts.script(game) };
      },
    }),
  );
  return { ...r, played, user };
}

// ── Happy ────────────────────────────────────────────────────────────

test("a best-of-7 stops at the fourth win: a sweep is four games", () => {
  const r = series({ toWin: 4, script: () => true });
  assert.deepEqual(
    r.played.map((g) => g.game),
    [1, 2, 3, 4],
  );
  assert.equal(r.games.length, 4);
  assert.equal(r.events.length, 4, "one event list per game");
});

test("a series that goes the distance is seven games", () => {
  const r = series({ toWin: 4, script: (g) => g % 2 === 1 });
  assert.equal(r.games.length, 7);
  assert.equal(r.games.filter((g) => g.userWin).length, 4);
});

test("a one-game mode (Blacktop) plays one game", () => {
  assert.equal(series({ toWin: 1, script: () => false }).games.length, 1);
});

test("each game is played at the strengths of that game's adjusted rosters", () => {
  const r = series({
    toWin: 4,
    script: () => true,
    traits: (user) => ({ [user[0]!.player.id]: { id: "hot-hand", chance: 100 } }),
  });
  for (const g of r.played) assert.deepEqual([g.us, g.cs], [82, 80], `game ${g.game}`);
});

test("traits see the results so far: Chip on Shoulder lifts the game after a loss", () => {
  const r = series({
    toWin: 4,
    script: (g) => g !== 1,
    traits: (user) => ({ [user[0]!.player.id]: { id: "chip-on-shoulder", chance: 100 } }),
  });
  assert.deepEqual(
    r.played.map((g) => g.us),
    [80, 80 + 12 / 5, 80, 80, 80],
  );
});

// ── Invalid input ────────────────────────────────────────────────────

test("no traits on anyone: every game is played at the plain strengths with no events", () => {
  const r = series({ toWin: 4, script: () => false });
  assert.ok(r.played.every((g) => g.us === 80 && g.cs === 80));
  assert.ok(r.events.every((e) => e.length === 0));
});
