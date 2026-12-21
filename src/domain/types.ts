export interface Player {
  id: number;
  name: string;
  // Most iconic jersey number, shown on the player silhouette.
  number: number;
  /** He wore "00" (number is 0): show it with jerseyNumber(). */
  doubleZero?: boolean;
  // 1-3 eligible positions, most natural first, e.g. ["PG", "SF", "PF"].
  positions: string[];
  /** The decade(s) he played in ("1990s-2000s"); a season version's decade ("2000s"). */
  era: string;
  /** A season version ("2009 Kobe Bryant"): the season's end year. Absent for players without one. */
  season?: number;
  // The jersey team comes first (the player's iconic team, Shaq = Lakers);
  // the rest follow in career order.
  teams: string[];
  rating: number;
  /** Per-pool rating overrides, e.g. { "modern-day": 90 }. Falls back to `rating`. */
  poolRatings?: Partial<Record<string, number>>;
  /** Per-pool jersey overrides, e.g. { "2010s-stars": { team: "Thunder", number: 35 } }. */
  poolJerseys?: Partial<Record<string, { team: string; number: number }>>;
  /** Honours: a season version's are his career so far ("6x MVP" on a 1980 card), others' his whole career. */
  accolades: string[];
  /** A season version's: what he won that season ("MVP", "Champion", "All-NBA 1st"), from src/content/seasonAwards. */
  seasonAccolades?: string[];
  categories: string[];
  /** Home country ("USA", "France"…): same-country chemistry in the International pool. */
  country?: string;
  /** Active players: this season's team and number, worn in the Modern Day pool. */
  current?: { team: string; number: number };
}

export type CategoryId =
  | "hall-of-fame"
  | "all-stars"
  | "champions"
  | "nba-75"
  | "international"
  | "retired-jerseys"
  | "all-decades"
  | "modern-day";

export interface Category {
  id: CategoryId;
  name: string;
  description: string;
}

/** A player entry in a per-pool file. Self-contained, pool-specific rating/team. */
export interface PoolEntry {
  entryId: string;
  playerId: number;
  name: string;
  number: number;
  /** "00" rather than 0. */
  doubleZero?: boolean;
  positions: string[];
  era: string;
  team: string; // primary team for this pool
  teams: string[]; // all teams (for chemistry)
  rating: number;
  accolades: string[];
  country: string;
  rings: number;
  draftYear: number | null;
  /** The season this entry is (its end year: 2009 is 2008-09), with that season's team, rating and honours so far. */
  season?: number;
  /** What he won that season (not in the pool files: build-pool-data adds it from src/content/seasonAwards.json). */
  seasonAccolades?: string[];
}

/** The number on his jersey as worn: "00" or "23". */
export const jerseyNumber = (p: { number: number; doubleZero?: boolean }): string =>
  p.doubleZero ? "00" : String(p.number);

/** What a card shows for when he played: his season ("2009"), or his era for a player without one. */
export const eraLabel = (p: Pick<Player, "era" | "season">): string => (p.season ? String(p.season) : p.era);

/**
 * The line under a player's name on a card or roster row: positions, his
 * season (or era), and the team he's wearing ("PG · 1998 · Trail Blazers").
 */
export const playerLine = (p: Pick<Player, "positions" | "era" | "season" | "teams">): string =>
  [p.positions.join("/"), eraLabel(p), p.teams[0]].filter(Boolean).join(" · ");

/** Convert a PoolEntry to a Player (for draft, simulation, chemistry). */
export function poolEntryToPlayer(entry: PoolEntry): Player {
  return {
    id: entry.playerId,
    name: entry.name,
    number: entry.number,
    ...(entry.doubleZero ? { doubleZero: true } : {}),
    positions: entry.positions,
    era: entry.era,
    ...(entry.season ? { season: entry.season } : {}),
    teams: [entry.team, ...entry.teams.filter((t) => t !== entry.team)],
    rating: entry.rating,
    accolades: entry.accolades,
    ...(entry.season ? { seasonAccolades: entry.seasonAccolades ?? [] } : {}),
    categories: [], // not needed in per-pool system
    country: entry.country,
  };
}

export type Side = "user" | "cpu";

export interface RosterEntry {
  player: Player;
  paid: number; // amount the winning side actually spent
  userBid: number; // both sides' bids from the resolving round, for the results reveal
  cpuBid: number;
  // Handed over for free because the other roster was already full — nobody
  // bid, so the results show "–" rather than $0.
  auto?: true;
  // Who passed in the resolving round, so the results say "Pass", not $0.
  userPassed?: true;
  cpuPassed?: true;
  // Snake Draft: taken with a pick, not bought, so nothing about him is a price.
  picked?: true;
}

export type Roster = (RosterEntry | null)[];

export const ROSTER_SIZE = 5;
export const STARTING_BUDGET = 25;
/** The pool every player has from the start: the fallback when no other pool fits. */
export const DEFAULT_POOL: CategoryId = "modern-day";
// Slot 0 = PG ... slot 4 = C.
export const ROSTER_POSITIONS = ["PG", "SG", "SF", "PF", "C"] as const;

/** A name as the card's two lines: the first word, then the rest ("Otto" / "Porter Jr."); a one-word name sits on the second. */
export function nameLines(name: string): { first: string; rest: string } {
  const words = name.trim().split(/\s+/);
  if (words.length < 2) return { first: "", rest: words[0] ?? "" };
  return { first: words[0], rest: words.slice(1).join(" ") };
}
