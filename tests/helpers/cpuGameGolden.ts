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
export const CPU_GAME_DIGESTS = [
  "391a15c27f44a588279e04512223d45a1812bf5d55a723a34a9a40efe43539cf",
  "2c20d79b1abc30b146b0fe97e34ff19ec345add73f579a3bcb3b0a3394947b19",
  "5db19f6fc95ad8bf63ecc928abf0b67667d5ef7cb05c36ce4e99487199833b84",
  "84d59153be367bd7fb3aa69215504901b61b8b5eccb1ad4dda8a8e64adf9f4d6",
];

if (require.main === module) goldenMain(cpuGames, "games");
