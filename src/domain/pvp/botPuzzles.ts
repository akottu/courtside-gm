/**
 * How an AI GM plays the daily puzzles: it sees each player's rating through
 * a haze that's thicker the lower its level, and plays what it sees.
 *
 * - Higher or Lower: it guesses from its read of the next card, so close
 *   calls are where it slips; the run ends at its first wrong guess.
 * - Beat the Number: the cheapest five it believes beats the target (with a
 *   little margin, more when its read is worse); if none, the five it rates best.
 *
 * Rescue Job is bid by the CPU logic itself (rescueMovesAs in ./modes/rescueJob).
 */
import { normalizeDifficulty, type CpuDifficulty } from "@/domain/cpu/cpu";
import { BTN_ROSTER, type BeatPuzzle } from "@/domain/modes/beatTheNumber";
import { higherLowerRun, HL_RUN_LENGTH, type Guess } from "@/domain/modes/higherLower";
import { costOf, perfectScore, type PricedPlayer } from "@/domain/modes/perfectTeam";
import { random, withSeed } from "@/domain/rng";
import type { Player } from "@/domain/types";

/** How far off (in rating points, one standard deviation) each level reads a player. */
export const BOT_READ_NOISE: Record<string, number> = {
  rookie: 7,
  pro: 5.5,
  starter: 4.5,
  "all-star": 3.5,
  superstar: 2.75,
  "hall-of-fame": 2,
  legend: 1.25,
};

const noiseOf = (skill: CpuDifficulty) => BOT_READ_NOISE[normalizeDifficulty(skill)] ?? BOT_READ_NOISE.starter;

/** A normal draw (Box–Muller) from a named stream. */
function gauss(stream: string): number {
  const u = Math.max(random(`${stream}:u`), 1e-9);
  const v = random(`${stream}:v`);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** A bot's guesses at a Higher or Lower run, up to and including its first wrong one. */
export function botHigherLowerGuesses(runSeed: string, skill: CpuDifficulty, seed: string, run?: Player[]): Guess[] {
  const cards = run ?? higherLowerRun(runSeed);
  const sigma = noiseOf(skill);
  return withSeed(seed, () => {
    const guesses: Guess[] = [];
    for (let i = 0; i + 1 < cards.length && guesses.length < HL_RUN_LENGTH; i++) {
      const read = cards[i + 1].rating + sigma * gauss(`hl:${i}`);
      const guess: Guess = read > cards[i].rating ? "higher" : "lower";
      guesses.push(guess);
      const right = guess === "higher" ? cards[i + 1].rating > cards[i].rating : cards[i + 1].rating < cards[i].rating;
      if (!right) break;
    }
    return guesses;
  });
}

/** A bot's five for a Beat the Number puzzle (player ids from the market). */
export function botBeatPicks(
  puzzle: Pick<BeatPuzzle, "market" | "pool" | "targetScore">,
  skill: CpuDifficulty,
  seed: string,
): number[] {
  const sigma = noiseOf(skill);
  return withSeed(seed, () => {
    // Its read of each player: the rating, give or take.
    const seen: PricedPlayer[] = puzzle.market.map((p) => ({
      price: p.price,
      player: { ...p.player, rating: p.player.rating + sigma * gauss(`btn:${p.player.id}`) },
    }));
    const need = puzzle.targetScore + sigma / 2;
    let best: { ids: number[]; cost: number; score: number } | null = null;
    let strongest: { ids: number[]; score: number } | null = null;
    const pick: PricedPlayer[] = [];
    const walk = (start: number) => {
      if (pick.length === BTN_ROSTER) {
        const score = perfectScore(pick, puzzle.pool);
        const ids = pick.map((p) => p.player.id);
        if (!strongest || score > strongest.score) strongest = { ids, score };
        const cost = costOf(pick);
        if (score >= need && (!best || cost < best.cost || (cost === best.cost && score > best.score)))
          best = { ids, cost, score };
        return;
      }
      for (let i = start; i < seen.length; i++) {
        pick.push(seen[i]);
        walk(i + 1);
        pick.pop();
      }
    };
    walk(0);
    const chosen = (best ?? strongest) as { ids: number[] } | null;
    return chosen ? chosen.ids : [];
  });
}
