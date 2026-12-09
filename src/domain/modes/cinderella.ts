import type { CpuTier } from "@/domain/cpu/cpu";
import { random, withSeed } from "@/domain/rng";

/**
 * Cinderella: you're a 16 seed in a 64-team tournament of AI GMs. Every round
 * is a fresh draft with the full budget and a best-of-7 against whoever came
 * out of your part of the bracket. Seeds set the other GMs' CPU levels and
 * facilities: a 1 seed is a Legend with an Elite Campus, you've got a
 * Practice Gym. So the first round is the 1 seed, the second the winner of
 * 8 vs 9 (the easiest, if you get there), then the 4/5 pod, the 2/3 pod, and
 * two region champions. One loss and the run is over; the rest of the
 * bracket plays out without you. Upsets happen everywhere: the series are
 * played with the usual luck, and the AI games with odds from their levels.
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

export interface Facility {
  name: string;
  /** Added to the team's strength for the series (about 8% of a series a point). */
  bonus: number;
}

/** Your facility: a 16 seed's. */
export const YOUR_FACILITY: Facility = { name: "Practice Gym", bonus: 0.5 };

/** A seed's facilities: the higher the seed, the better. */
export function seedFacility(seed: number): Facility {
  if (seed <= 1) return { name: "Elite Campus", bonus: 2.5 };
  if (seed <= 3) return { name: "Sports Science Center", bonus: 2 };
  if (seed <= 5) return { name: "Performance Lab", bonus: 1.5 };
  if (seed <= 8) return { name: "Training Staff", bonus: 1 };
  return YOUR_FACILITY;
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
  /** Series wins: the winner's, then the loser's. */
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

/** How the CPU levels rate against each other (their starting CPU ratings): an AI series' odds. */
const LEVEL_RATING: Record<CpuTier, number> = {
  rookie: 614,
  pro: 1162,
  starter: 1351,
  "all-star": 1624,
  superstar: 1846,
  "hall-of-fame": 2018,
  legend: 2089,
};
/** A facility point in rating terms (a point is about 8% of a series). */
const FACILITY_RATING = 56;

/** The chance `a` takes a series from `b`, two AI GMs. */
export function aiSeriesOdds(a: BracketTeam, b: BracketTeam): number {
  const ra = LEVEL_RATING[a.level ?? "starter"] + a.facility.bonus * FACILITY_RATING;
  const rb = LEVEL_RATING[b.level ?? "starter"] + b.facility.bonus * FACILITY_RATING;
  return 1 / (1 + 10 ** ((rb - ra) / 400));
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
          ? { name: "You", seed: s, region: r, level: null, facility: YOUR_FACILITY, you: true }
          : { name: names[n++], seed: s, region: r, level: seedLevel(s), facility: seedFacility(s), you: false };
      }),
    );
    return { teams, region };
  });
}

/** A best-of-7 between two AI GMs: the winner on the odds, the loser's games from how close it was. */
function aiSeries(a: BracketTeam, b: BracketTeam, key: string): { winner: BracketTeam; score: [number, number] } {
  const odds = aiSeriesOdds(a, b);
  const aWins = random(`${key}:w`) < odds;
  // A closer matchup goes longer: the loser takes 0-3 games, more likely near even.
  const closeness = 1 - Math.abs(odds - 0.5) * 2;
  const loserGames = Math.min(3, Math.floor(random(`${key}:g`) * (2 + closeness * 2.5)));
  return { winner: aWins ? a : b, score: [4, loserGames] };
}

/**
 * Run `seed`'s bracket after your results so far (one per round you played:
 * your series wins and theirs). Every AI series is drawn from the run's seed,
 * so the same run always has the same bracket; yours are the series you
 * played. Once you're out (or champion) the rest plays out to a champion;
 * while you're in, it stops at your next game.
 */
export function cinderellaBracket(seed: string, results: { userWins: number; cpuWins: number }[]): Bracket {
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
          const score: [number, number] = [
            Math.max(mine.userWins, mine.cpuWins),
            Math.min(mine.userWins, mine.cpuWins),
          ];
          games.push({ round, slot, a, b, winner, score });
          next.push(winner);
          continue;
        }
        const { winner, score } = aiSeries(a, b, `r${round}s${slot}`);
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
