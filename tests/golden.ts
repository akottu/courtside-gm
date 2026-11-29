// Plays many seeded CPU drafts with a fixed scripted user and prints a digest.
// Run before and after an engine change: identical output = identical behavior.
import playersData from "@/content/players.json";
import { withSeed } from "@/domain/rng";
import * as D from "@/domain/draft/draft";
import { simulateSeries } from "@/domain/simulation/simulation";
import { CATEGORIES } from "@/domain/players/categories";
import type { Player } from "@/domain/types";
import { createHash } from "crypto";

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

if (require.main === module) {
  const h = createHash("sha256");
  let n = 0;
  for (const cat of CATEGORIES)
    for (let i = 0; i < 60; i++) {
      h.update(playCpuGame(`g${i}`, cat.id, i));
      n++;
    }
  console.log(n, "games digest", h.digest("hex"));
}
