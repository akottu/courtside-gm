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
export const CPU_GAME_DIGESTS = [
  "4c76f568adca4b7d86df1c7376099cb0142aa6895c283d052994bbf72a3a2ac2",
  "202ae1e2c83ee9b47042851798f823e6216ad6281f7e646c81ed4e8564e11b85",
  "7401e4e1665c2315643623a83b7870e82248e5f0b51fe24b5c7c0a628ece767d",
  "3e479e68f05a3c41d40e6c2ceadf970ffaa65cc4fcc8dd809d3846824ae61216",
];

if (require.main === module) goldenMain(cpuGames, "games");
