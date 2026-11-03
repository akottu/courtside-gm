export interface Player {
  id: number;
  name: string;
  // Most iconic jersey number, shown on the player silhouette.
  number: number;
  // 1-3 eligible positions, most natural first, e.g. ["PG", "SF", "PF"].
  positions: string[];
  era: string;
  teams: string[];
  rating: number;
  accolades: string[];
  categories: string[];
}

export type CategoryId =
  | "hall-of-fame"
  | "2010s-stars"
  | "all-decades"
  | "nba-75"
  | "modern-day";

export interface Category {
  id: CategoryId;
  name: string;
  description: string;
}

export type Side = "user" | "cpu";

export interface RosterEntry {
  player: Player;
  paid: number; // amount the winning side actually spent
  userBid: number; // both sides' bids from the resolving round, for the results reveal
  cpuBid: number;
}

export type Roster = (RosterEntry | null)[];

export const ROSTER_SIZE = 5;
export const STARTING_BUDGET = 25;
// Slot 0 = PG ... slot 4 = C.
export const ROSTER_POSITIONS = ["PG", "SG", "SF", "PF", "C"] as const;
