/**
 * Luxury Tax tuning: how far past the soft cap pays off, for a sharp CPU.
 * Two Legend CPUs draft against each other; one reaches `reach` dollars past
 * the cap, the other a fixed baseline. For each reach, its chance to win.
 * The tax is right when going a few dollars over helps a little and going
 * far over hurts: the best reach is small but not zero.
 *
 *   npx tsx scripts/cpu/luxury-tax-tune.ts [games] [baseline]
 */
import { cpuActionFor, flipPerspective, resolveRound, settle, type DraftState } from "@/domain/draft/draft";
import { cpuWinChance, setTestSkill, skillAt } from "@/domain/cpu/cpuBrain";
import { createModeDraft } from "@/domain/draft/draft";
import { LUX_REACH_SHARPEST, luxuryTaxes, spentOn } from "@/domain/modes/luxuryTax";
import { drawPool } from "@/domain/players/pools";
import { random, withSeed } from "@/domain/rng";

const POOLS = ["modern-day", "all-stars", "hall-of-fame", "espn-100", "fan-favorites", "athletic-freaks"];
const games = Number(process.argv[2] ?? 200);
const baseline = Number(process.argv[3] ?? LUX_REACH_SHARPEST);

function act(s: DraftState, side: "user" | "cpu", reach: number) {
  // A Legend's habits with this reach.
  setTestSkill({ ...skillAt(1), reach });
  try {
    const view = side === "cpu" ? s : flipPerspective(s);
    return cpuActionFor({ ...view, difficulty: "legend" }, "legend");
  } finally {
    setTestSkill(null);
  }
}

/** The chance `reach` beats the baseline in one draft (it plays the user side). */
function duel(reach: number, seed: string): { p: number; over: number; tax: number } {
  return withSeed(seed, () => {
    const pool = POOLS[Math.floor(random(`${seed}:pool`) * POOLS.length)];
    let s: DraftState = {
      ...createModeDraft({
        category: pool,
        pool: drawPool(pool),
        difficulty: "legend",
        userBudget: 50,
        cpuBudget: 50,
        economyBudget: 25,
      }),
      luxuryTax: true,
      humans: [],
    };
    for (let g = 0; g < 400 && s.phase !== "done"; g++) {
      if (s.phase === "bidding") s = resolveRound(s, act(s, "user", reach), act(s, "cpu", baseline));
      s = settle(s);
    }
    return { p: 1 - cpuWinChance(s), over: Math.max(0, spentOn(s.userRoster) - 25), tax: luxuryTaxes(s).user };
  });
}

for (const reach of [0, 2, 4, 6, 8, 12, 16, 25]) {
  let p = 0,
    over = 0,
    tax = 0;
  for (let i = 0; i < games; i++) {
    const r = duel(reach, `lux-${i}`);
    p += r.p;
    over += r.over;
    tax += r.tax;
  }
  console.log(
    `reach ${String(reach).padStart(2)}: wins ${((p / games) * 100).toFixed(1)}% · spends ${(over / games).toFixed(1)} over · tax ${(tax / games).toFixed(2)}`,
  );
}
