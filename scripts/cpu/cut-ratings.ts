/**
 * Where should each CPU level's rating start in The Cut ("gauntlet")? Plays
 * groups of the seven CPU levels plus an eighth Starter seat: every round each
 * GM still in drafts against the round's CPU (Rookie for the full field up to
 * Legend for the last two, src/domain/pvp/groupGauntlet eliminationTier) the
 * way its level would, and the lowest team score is cut, until one is left.
 * Every pair of seats is scored by who lasted longer, and Elo ratings
 * (RATING_SCALE) are fitted to it, the Starter anchored at 900.
 *
 *   N=60 npx tsx --conditions=react-server scripts/cpu/cut-ratings.ts
 */
import { CPU_TIER_IDS, type CpuTier } from "@/domain/cpu/cpu";
import { eliminationTier, gauntletRoundDraft, gauntletStrength } from "@/domain/pvp/groupGauntlet";
import { pickRandomPool } from "@/domain/players/randomPool";
import { RATING_SCALE } from "@/domain/pvp/rating";
import { withSeed } from "@/domain/rng";
import { playBotDraft } from "@/server/botGames";

const SEATS: CpuTier[] = ["starter", ...CPU_TIER_IDS];
const N = Number(process.env.N ?? 60);

/** How many rounds each seat lasted in one game of The Cut (the winner the most). */
function lasted(g: number): number[] {
  const field = SEATS.length;
  const out = new Array(field).fill(0);
  let alive = SEATS.map((_, i) => i);
  for (let round = 1; alive.length > 1; round++) {
    const spec = withSeed(`cut:${g}:${round}:pool`, () => ({
      category: pickRandomPool(10),
      difficulty: eliminationTier(alive.length, field).difficulty,
    }));
    const score = alive.map((seat) =>
      withSeed(`cut:${g}:${round}:${seat}`, () => {
        const d = playBotDraft(gauntletRoundDraft(spec), SEATS[seat]);
        return gauntletStrength(d.userRoster, d.category);
      }),
    );
    const low = Math.min(...score);
    const cut = alive[score.indexOf(low)];
    alive.forEach((seat) => (out[seat] = round));
    alive = alive.filter((s) => s !== cut);
  }
  out[alive[0]] += 1;
  return out;
}

const score = SEATS.map(() => SEATS.map(() => 0));
for (let g = 0; g < N; g++) {
  const r = lasted(g);
  for (let i = 0; i < SEATS.length; i++)
    for (let j = 0; j < SEATS.length; j++)
      if (i !== j) score[i][j] += r[i] > r[j] ? 1 : r[i] === r[j] ? 0.5 : 0;
  process.stderr.write(`${g + 1}/${N}\r`);
}
const rating = SEATS.map(() => 0);
for (let it = 0; it < 4000; it++) {
  const grad = SEATS.map(() => 0);
  for (let i = 0; i < SEATS.length; i++)
    for (let j = 0; j < SEATS.length; j++) {
      if (i === j) continue;
      grad[i] += score[i][j] / N - 1 / (1 + 10 ** ((rating[j] - rating[i]) / RATING_SCALE));
    }
  for (let i = 0; i < SEATS.length; i++) rating[i] += 40 * grad[i];
  const anchor = rating[0];
  for (let i = 0; i < SEATS.length; i++) rating[i] -= anchor;
}
console.log(JSON.stringify({ gauntlet: Object.fromEntries(CPU_TIER_IDS.map((t, i) => [t, Math.round(rating[i + 1] + 900)])) }));
