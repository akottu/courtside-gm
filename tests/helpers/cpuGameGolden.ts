// Plays many seeded CPU drafts with a fixed scripted user and prints a digest.
// Run before and after an engine change: identical output = identical behavior.
// The tests play it in parts (./goldenDigest), one test file per part.
// Pinned by tests/unit/draft/cpuGameGolden.part<1-4>.test.ts; run alone: npx tsx tests/helpers/cpuGameGolden.ts
import playersData from "@/content/players.json";
import { withSeed } from "@/domain/rng";
import * as D from "@/domain/draft/draft";
import { simulateSeries } from "@/domain/simulation/simulation";
import { CATEGORIES } from "@/domain/players/categories";
import type { Player } from "@/domain/types";
import { goldenMain, type Golden } from "./goldenDigest";

const P = playersData as Player[];
export function playCpuGame(seed: string, cat: string, policy: number) {
  const { s, series } = withSeed(seed, () => {
    let s = D.createDraft(cat as any, P);
    let guard = 0;
    while (s.phase !== "done" && guard++ < 500) {
      if (s.phase === "bidding") {
        const p = s.currentPlayer!;
        const r = (p.rating * 7 + policy * 13 + s.history.length) % 10;
        if (s.userBudget > 0 && r < 2) s = D.submitUserAction(s, { passed: true });
        else
          s = D.submitUserAction(s, {
            passed: false,
            amount: Math.min(s.userBudget, Math.floor(p.rating / 15) + (r % 3) - 1),
          });
      } else if (s.phase === "revealing") s = D.advanceAfterReveal(s);
      else if (s.phase === "placing") s = D.placeUserPick(s, s.placementOptions![policy % s.placementOptions!.length]);
      else if (s.phase === "auto-awarding") s = D.awardNextFreePlayer(s);
    }
    return { s, series: simulateSeries(s.userRoster, s.cpuRoster) };
  });
  // `auto` is a display-only label on free transfers; leave it out so the
  // digest tracks gameplay alone.
  // Same for the "passed" labels on roster entries (history keeps its own).
  const strip = function (this: Record<string, unknown>, k: string, v: unknown) {
    if (k === "auto") return undefined;
    if ((k === "userPassed" || k === "cpuPassed") && "paid" in this) return undefined;
    return v;
  };
  return JSON.stringify(
    { u: s.userRoster, c: s.cpuRoster, h: s.history, b: [s.userBudget, s.cpuBudget], series },
    strip,
  );
}

/** 60 seeded games per pool, each with its own seed and user policy. */
export const cpuGames: Golden<{ seed: string; cat: string; policy: number }> = {
  jobs: CATEGORIES.flatMap((cat) => Array.from({ length: 60 }, (_, i) => ({ seed: `g${i}`, cat: cat.id, policy: i }))),
  play: ({ seed, cat, policy }) => playCpuGame(seed, cat, policy),
};

// Re-recorded for data-only changes: the NBA 75 pool, then jersey teams and numbers
// (game outcomes verified identical both times). Re-recorded Nov 25 2026 after three
// weeks of deliberate changes: new pools (more games per run), the ratings passes, CPU
// bidding floors and tiers, and chemistry. Re-recorded Nov 27 2026: the CPU brain
// (src/domain/cpu/cpuBrain) and luck that depends on the players dealt (src/domain/simulation/luck).
// Dec 2 2026: split into four parts (same games; together they give the earlier
// all-games digest a18e04da…f54ff2d8d, checked from one play-through).
// Dec 3 2026, merge of main: every pool rebuilt from rules as season versions
// (fb09a4f, 4b03aa0, 51a3c78 and the pool commits after), which changes all 8 pools'
// games. The one rule change that reaches these games, a side with $0 has no say
// (6630073), changed Champions, NBA 75 and Modern Day on the old data and nothing else
// (checked per pool: the merged code on the old data with that rule switched off gives
// the old digests for every pool); on the new data no game here reaches it (same
// digests with it switched off). All games: 5631d880…4e164bdfaa.
// Dec 4 2026: two gameplay fixes. normalQuantile (cpuBrain) had the wrong sign in
// its tails, so the CPU look-ahead's jitters change (parts 1 and 2 change with it
// alone); close teams' series odds now follow the luck curve instead of ~0.54 for
// the user (luckyStrengths; parts 1, 2 and 4 change with it alone). With both
// reverted the old digests come back, so nothing else here moved. All games: 054b36cc…a79f754c.
// Dec 6 2026: CPU calibration. Every level plays one skill ladder (CPU_LADDER, in
// place of each mode's tuned sharpness) with its own learned strategy per mode
// (cpuStrategies), so every CPU bid here can change; all four parts move.
// Dec 6 2026, later: the CPU never bids past one over what the other side can
// bid (cpuActionFor, mostToWin): those bids only threw money away. Every part
// moves where a CPU used to overshoot.
// Dec 8 2026: Standard's strategies relearned with real people's drafts in the
// field, and each level learned who to picture across the table (oppStar,
// oppGreed). With the old strategies file the old digests come back, so only the
// new strategies moved anything. All games: f995e06c…9771c146.
// Dec 11 2026: players.json's id 90001 was the old combined "The Monstars" (rated 49);
// it's now Pound (91), as in the Space Jam Toons pool. These games draw from players.json,
// and one game per pool moves (g57, all in part 2); with the old record the old digests
// come back. All games: 90a969d2…3be10b0d7.
// Dec 13 2026: six cards' teams fixed in players.json (Chance the Rapper, Jack Harlow, Quavo and
// Drake to Celebrity; Bo Cruz to the Celtics and Kermit Wilts to the 76ers, as in Hustle). Only
// the games that deal one of them move (g1 and g56 in every pool, parts 2 and 1); with the old
// players.json the old digests come back. All games: 550baee4…f945dde83.
// Dec 20 2026: one label per award in the pools and players.json ("2x Sixth Man", "6MOY" and
// "6th Man of the Year" are all "Sixth Man of the Year" now; ROY, MIP, Defensive POY and
// All-Defensive likewise). The players in these games carry their accolades, so every part's
// digest moves; with accolades left out of the digest, before and after are identical
// (55b6ba37…a611a76), so no game played differently. All games: b705f7d6…a1260feeb.
export const CPU_GAME_DIGESTS = [
  "dcee8b2584d7bd25173e0321a99eccd705d00fa77c452cb4427bbad30155a16f",
  "cb14b63ce549e22a1cb5eab01a7ef28b92c1e387ec97510eea2631957979fd70",
  "f1a94aee361d78d9181c9df268e002aa5b4e430d1e06ab49e43d89873f0202e3",
  "688b5df3781047088fd3dde5473a757edc7f535a2e4e28c1108e0a7f4abe0d1d",
];

if (require.main === module) goldenMain(cpuGames, "games");
