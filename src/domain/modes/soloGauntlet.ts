import type { CpuDifficulty } from "@/domain/cpu/cpu";

/**
 * The solo Gauntlet's ladder: a fresh draft every round against a tougher CPU,
 * five rounds at each level from Rookie up, then Legend until you lose. Each
 * round is a rated game against that round's level (the "solo-gauntlet"
 * rating), so a long run past strong levels is what raises it.
 */
export const SOLO_GAUNTLET_TIERS: { name: string; difficulty: CpuDifficulty; emoji: string; rounds: number }[] = [
  { name: "Rookie", difficulty: "rookie", emoji: "🌱", rounds: 5 },
  { name: "Pro", difficulty: "pro", emoji: "⚡", rounds: 5 },
  { name: "Starter", difficulty: "starter", emoji: "🏀", rounds: 5 },
  { name: "All-Star", difficulty: "all-star", emoji: "⭐", rounds: 5 },
  { name: "All-NBA", difficulty: "superstar", emoji: "💫", rounds: 5 },
  { name: "Hall of Fame", difficulty: "hall-of-fame", emoji: "🏛️", rounds: 5 },
  { name: "Legend", difficulty: "legend", emoji: "👑", rounds: Infinity },
];

/** Which level a round (1 = the first) is played against, as an index into SOLO_GAUNTLET_TIERS. */
export function soloGauntletTierIndex(round: number): number {
  let acc = 0;
  for (let i = 0; i < SOLO_GAUNTLET_TIERS.length; i++) {
    acc += SOLO_GAUNTLET_TIERS[i].rounds;
    if (round <= acc) return i;
  }
  return SOLO_GAUNTLET_TIERS.length - 1;
}

/**
 * Each saved round's number, from a player's Gauntlet games oldest first: a
 * win moves the run up a round, a loss ends it (the next game is round 1).
 */
export function soloGauntletRounds(games: { user_won: boolean }[]): number[] {
  let round = 1;
  return games.map((g) => {
    const r = round;
    round = g.user_won ? round + 1 : 1;
    return r;
  });
}
