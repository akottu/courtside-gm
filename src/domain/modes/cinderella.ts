import type { CpuTier } from "@/domain/cpu/cpu";
import { random, withSeed } from "@/domain/rng";

/**
 * Cinderella: you're a 16 seed in a 64-team tournament of AI GMs. Every round
 * is a fresh draft with the full budget and one game, win or go home, against
 * whoever came out of your part of the bracket. Seeds set the other GMs' CPU
 * levels and facilities: a 1 seed is a Legend with an Elite Campus. You start
 * with Training Staff, and each weekend you survive (rounds 1-2, 3-4, 5-6, as
 * in the real tournament) the tournament money and boosters buy a big
 * upgrade over the week off: a Sports Science Center for the Sweet 16, an
 * Elite Campus for the Final Four. So the run builds: the first round (the 1
 * seed) is the steepest. Then the winner of 8 vs 9 (the
 * easiest, if you get there), the 4/5 pod, the 2/3 pod, and two region
 * champions. One loss and the run is over; the rest of the bracket plays out
 * without you. One game is where upsets live: the AI games are single games
 * too, with odds from their levels and facilities.
 */

/** The six rounds. */
export const CINDERELLA_ROUNDS: { name: string; short: string }[] = [
  { name: "Round of 64", short: "R64" },
  { name: "Round of 32", short: "R32" },
  { name: "Sweet 16", short: "S16" },
  { name: "Elite Eight", short: "E8" },
  { name: "Final Four", short: "F4" },
  { name: "Championship", short: "Final" },
];

/** Rounds in a full run (win them all to take the title). */
export const CINDERELLA_ROUND_COUNT = CINDERELLA_ROUNDS.length;

/** The round (1 = the first) clamped into the tournament. */
const clampRound = (round: number) => Math.min(Math.max(Math.floor(round) || 1, 1), CINDERELLA_ROUND_COUNT);

/** Round `round`'s name. */
export const cinderellaRound = (round: number) => CINDERELLA_ROUNDS[clampRound(round) - 1];

export const REGIONS = ["East", "West", "South", "Midwest"] as const;
/** Your seed. */
export const YOUR_SEED = 16;

/** A seed's CPU level: the 1 seeds are Legends, the 15 and 16 seeds Rookies. */
export function seedLevel(seed: number): CpuTier {
  if (seed <= 1) return "legend";
  if (seed <= 3) return "hall-of-fame";
  if (seed <= 5) return "superstar";
  if (seed <= 8) return "all-star";
  if (seed <= 11) return "starter";
  if (seed <= 14) return "pro";
  return "rookie";
}

/** Wins that take a round: one game. */
export const CINDERELLA_WINS_NEEDED = 1;

export interface Facility {
  name: string;
  /** Added to the team's strength for the game (about 6% of a single game a point). */
  bonus: number;
}

/** The facilities, worst to best: seeds and your run climb the same ladder. */
export const FACILITIES: Facility[] = [
  { name: "Practice Gym", bonus: 0.5 },
  { name: "Training Staff", bonus: 1 },
  { name: "Performance Lab", bonus: 1.5 },
  { name: "Sports Science Center", bonus: 2 },
  { name: "Elite Campus", bonus: 2.5 },
];

/** A seed's facilities: the higher the seed, the better (the 1 seeds an Elite Campus). */
export function seedFacility(seed: number): Facility {
  if (seed <= 1) return FACILITIES[4];
  if (seed <= 3) return FACILITIES[3];
  if (seed <= 5) return FACILITIES[2];
  if (seed <= 8) return FACILITIES[1];
  return FACILITIES[0];
}

/** Your facilities each weekend of the run: rounds 1-2, the Sweet 16 and Elite Eight, the Final Four. */
export const WEEKEND_FACILITIES: Facility[] = [FACILITIES[1], FACILITIES[3], FACILITIES[4]];

/** The weekend a round is played on, after `wins` wins: 0 for rounds 1-2, 1 for 3-4, 2 for 5-6. */
function weekendAfter(wins: number): number {
  return Math.min(Math.max(Math.floor(Math.floor(wins) / 2) || 0, 0), WEEKEND_FACILITIES.length - 1);
}

/** Your facilities after `wins` wins: Training Staff to start, upgraded over each week off. */
export function yourFacility(wins: number): Facility {
  return WEEKEND_FACILITIES[weekendAfter(wins)];
}

/** Whether the win that made it `wins` ended a weekend and bought an upgrade. */
export function upgradedAfter(wins: number): boolean {
  return wins > 0 && weekendAfter(wins) > weekendAfter(wins - 1);
}

/** The 63 AI GMs, dealt into the bracket at random each run. */
export const CINDERELLA_GMS = [
  "Rivera",
  "Mbeki",
  "Okafor",
  "Halvorsen",
  "Lindqvist",
  "Moreau",
  "Brooks",
  "Castellanos",
  "Tanaka",
  "Novak",
  "Delgado",
  "Achebe",
  "Whitfield",
  "Kowalski",
  "Sato",
  "Fitzgerald",
  "Oyelaran",
  "Petrov",
  "Nakamura",
  "Abernathy",
  "Quintero",
  "Haddad",
  "Ostrowski",
  "Mensah",
  "Calloway",
  "Varga",
  "Lindgren",
  "Bustamante",
  "Kimura",
  "Odhiambo",
  "Thornton",
  "Alvarado",
  "Sorensen",
  "Iwu",
  "McAllister",
  "Bianchi",
  "Holloway",
  "Takahashi",
  "Ferreira",
  "Dumont",
  "Ramaswamy",
  "Kerrigan",
  "Nwosu",
  "Zielinski",
  "Park",
  "Esposito",
  "Vance",
  "Ibarra",
  "Kozlov",
  "Adeyemi",
  "Gallagher",
  "Matsuda",
  "Pereira",
  "Hartley",
  "Yilmaz",
  "Sandoval",
  "Okonkwo",
  "Bergstrom",
  "Coleman",
  "Arceneaux",
  "Lindholm",
  "Mwangi",
  "Prescott",
] as const;

export interface BracketTeam {
  /** A GM from CINDERELLA_GMS, or "You". */
  name: string;
  seed: number;
  region: number;
  level: CpuTier | null;
  /** Its facilities (yours as you start the run; yourFacility for later rounds). */
  facility: Facility;
  you: boolean;
}

export interface BracketGame {
  /** 1 = Round of 64. */
  round: number;
  /** Index in its round, top to bottom (Round of 64: 0-31; the final: 0). */
  slot: number;
  a: BracketTeam;
  b: BracketTeam;
  /** Null for your game not played yet. */
  winner: BracketTeam | null;
  /** The game's points: the winner's, then the loser's (games won, 1-0, for a run saved before points were kept). */
  score: [number, number] | null;
}

export interface Bracket {
  /** Every game played or set so far, round by round. */
  rounds: BracketGame[][];
  /** The round you're in now (your next game), or null if your run is over. */
  yourRound: number | null;
  /** Your next opponent, if you're still in. */
  opponent: BracketTeam | null;
  champion: BracketTeam | null;
  /** Your region (0-3). */
  region: number;
}

/** Seeds top to bottom in a region's Round of 64: 1v16, 8v9, 5v12, 4v13, 6v11, 3v14, 7v10, 2v15. */
const SEED_ORDER = [1, 16, 8, 9, 5, 12, 4, 13, 6, 11, 3, 14, 7, 10, 2, 15];

/** How the CPU levels rate against each other (their starting CPU ratings): an AI game's odds. */
const LEVEL_RATING: Record<CpuTier, number> = {
  rookie: 614,
  pro: 1162,
  starter: 1351,
  "all-star": 1624,
  superstar: 1846,
  "hall-of-fame": 2018,
  legend: 2089,
};
/**
 * Rating points per tenfold odds in one game. The CPU ratings are for a
 * best-of-7 (400); one game is much closer to a coin flip, so the same gap
 * counts for less (with their facilities, a 1 seed beats a 16 about 98% of the
 * time, an 8 a 9 about 68%).
 */
const GAME_SCALE = 1000;

/** A facility point in those terms (a point is about 6% of a single game). */
const FACILITY_RATING = 100;

/** The chance `a` wins one game against `b`, two AI GMs. */
export function aiGameOdds(a: BracketTeam, b: BracketTeam): number {
  const ra = LEVEL_RATING[a.level ?? "starter"] + a.facility.bonus * FACILITY_RATING;
  const rb = LEVEL_RATING[b.level ?? "starter"] + b.facility.bonus * FACILITY_RATING;
  return 1 / (1 + 10 ** ((rb - ra) / GAME_SCALE));
}

/** The 64 teams of run `seed`, by region and seed: you're the 16 seed of a region drawn at random. */
export function cinderellaField(seed: string): { teams: BracketTeam[][]; region: number } {
  return withSeed(`cinderella-field:${seed}`, () => {
    const region = Math.floor(random("region") * REGIONS.length);
    const names = [...CINDERELLA_GMS];
    for (let i = names.length - 1; i > 0; i--) {
      const j = Math.floor(random("names") * (i + 1));
      [names[i], names[j]] = [names[j], names[i]];
    }
    let n = 0;
    const teams = REGIONS.map((_, r) =>
      SEED_ORDER.map((s): BracketTeam => {
        const you = r === region && s === YOUR_SEED;
        return you
          ? { name: "You", seed: s, region: r, level: null, facility: yourFacility(0), you: true }
          : { name: names[n++], seed: s, region: r, level: seedLevel(s), facility: seedFacility(s), you: false };
      }),
    );
    return { teams, region };
  });
}

/** An AI game's losing score (low to high) and how much it's lost by (1 to margin). */
const AI_SCORE = { low: 94, high: 116, margin: 18 };

/** One game between two AI GMs, won on the odds, with a final score drawn in the usual range (AI_SCORE). */
function aiGame(a: BracketTeam, b: BracketTeam, key: string): { winner: BracketTeam; score: [number, number] } {
  const winner = random(`${key}:w`) < aiGameOdds(a, b) ? a : b;
  const loser = AI_SCORE.low + Math.floor(random(`${key}:pts`) * (AI_SCORE.high - AI_SCORE.low + 1));
  const margin = 1 + Math.floor(random(`${key}:margin`) * AI_SCORE.margin);
  return { winner, score: [loser + margin, loser] };
}

/**
 * Run `seed`'s bracket after your results so far (one per round you played:
 * your wins and theirs, and the points when the run kept them). Every AI game is drawn from the run's seed, so the
 * same run always has the same bracket; yours are the games you played. Once you're out (or champion) the rest plays out to a champion;
 * while you're in, it stops at your next game.
 */
export function cinderellaBracket(
  seed: string,
  results: { userWins: number; cpuWins: number; userScore?: number; cpuScore?: number }[],
): Bracket {
  const { teams, region } = cinderellaField(seed);
  return withSeed(`cinderella-bracket:${seed}`, () => {
    const rounds: BracketGame[][] = [];
    // Round of 64 in bracket order: the four regions top to bottom.
    let field: BracketTeam[] = teams.flat();
    let yourRound: number | null = null;
    let opponent: BracketTeam | null = null;
    for (let round = 1; round <= CINDERELLA_ROUND_COUNT; round++) {
      const games: BracketGame[] = [];
      const next: BracketTeam[] = [];
      for (let slot = 0; slot < field.length / 2; slot++) {
        const a = field[slot * 2];
        const b = field[slot * 2 + 1];
        if (a.you || b.you) {
          const them = a.you ? b : a;
          const mine = results[round - 1];
          if (!mine) {
            // Your next game: set, not played.
            games.push({ round, slot, a, b, winner: null, score: null });
            yourRound = round;
            opponent = them;
            next.push(a.you ? a : b);
            continue;
          }
          const youWon = mine.userWins > mine.cpuWins;
          const winner = youWon ? (a.you ? a : b) : them;
          // The points if the run kept them, else the games won.
          const [mineN, theirsN] =
            mine.userScore !== undefined && mine.cpuScore !== undefined
              ? [mine.userScore, mine.cpuScore]
              : [mine.userWins, mine.cpuWins];
          const score: [number, number] = youWon ? [mineN, theirsN] : [theirsN, mineN];
          games.push({ round, slot, a, b, winner, score });
          next.push(winner);
          continue;
        }
        const { winner, score } = aiGame(a, b, `r${round}s${slot}`);
        games.push({ round, slot, a, b, winner, score });
        next.push(winner);
      }
      rounds.push(games);
      // While you're still to play, the bracket stops at your game.
      if (yourRound !== null) break;
      field = next;
    }
    const final = rounds.length === CINDERELLA_ROUND_COUNT ? rounds[CINDERELLA_ROUND_COUNT - 1][0] : null;
    return { rounds, yourRound, opponent, champion: final?.winner ?? null, region };
  });
}

/** Your games so far, round by round: whom you played and how it went. */
export function yourPath(bracket: Bracket): BracketGame[] {
  return bracket.rounds.flatMap((games) => games.filter((g) => g.a.you || g.b.you));
}

/** "(1) Whitfield" */
export const teamLabel = (t: BracketTeam) => `(${t.seed}) ${t.name}`;

/**
 * The opponent seed an AI GM's Cinderella round expects (the favourite out of
 * that part of the bracket), for bots that play a round at a time.
 */
export const EXPECTED_SEEDS = [1, 8, 4, 2, 1, 1];
