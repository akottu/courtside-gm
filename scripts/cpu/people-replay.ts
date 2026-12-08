/**
 * Real people's Standard drafts (scripts/cpu/people/standard-drafts.json)
 * replayed against each CPU level: the same players in the same order, the
 * person bidding what they really bid. Prints each level's win chance, next
 * to the real result for the games played at that level.
 *
 *   npx tsx scripts/cpu/people-replay.ts
 */
import { readFileSync } from "node:fs";
import { CPU_TIER_IDS } from "@/domain/cpu/cpu";
import { cpuWinChance } from "@/domain/cpu/cpuBrain";
import { replayDraft } from "@/domain/cpu/cpuArena";
import { parseRecordedDraft, type RecordedDraft } from "@/domain/cpu/people";

export function loadRecorded(): RecordedDraft[] {
  const data = JSON.parse(readFileSync("scripts/cpu/people/standard-drafts.json", "utf8")) as {
    drafts: [string, string, string][];
  };
  return data.drafts.map(([category, tier, seq]) => parseRecordedDraft(category, tier, seq));
}

/** HALF=test: only the odd-numbered drafts, the ones learn-strategies.ts didn't learn on. */
const half = process.env.HALF;
const drafts = loadRecorded().filter((_, i) => (half === "test" ? i % 2 === 1 : half === "train" ? i % 2 === 0 : true));
let skipped = 0;
for (const tier of CPU_TIER_IDS) {
  let total = 0;
  let n = 0;
  drafts.forEach((d, i) => {
    const s = replayDraft(d, tier, `replay:${i}`);
    if (!s || s.phase !== "done") {
      if (tier === "rookie") skipped++;
      return;
    }
    total += cpuWinChance(s);
    n++;
  });
  console.log(`${tier.padEnd(13)} wins ${(total / n).toFixed(2)} of ${n} real drafts`);
}
console.log(`(${skipped} drafts skipped: a player no longer in the pool)`);
