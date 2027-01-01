/**
 * The Franchise: every GM builds one 13-man Full GM roster and hires
 * a head coach (the 14th spot, src/domain/modes/franchiseCoach) over a
 * calendar month, from one live board everybody shares.
 *
 * - The board always has 10 lots, each any player at all: a board can be
 *   full of stars or full of bench guys (they leave soon anyway). Each lot
 *   opens at its own price, a little above or below what the player is worth.
 *   At 3 to 5 random moments its price drops 15-35%, and at a random time
 *   2 to 3 days after it was listed it leaves the board, claimed or not
 *   (lotSchedule: the same for everyone, drawn from the lot's id). Whenever a
 *   lot is claimed or leaves, a new player takes the spot with a fresh price.
 * - First come, first served: claiming a lot pays its price right now.
 *   Claim as many as you can afford, any time.
 * - Money: $50 the day you join, plus $10 every other day you show up (open
 *   the board). Joining late, you start with $50 plus $5 for every day of
 *   the month already gone, so you're behind but still in it.
 * - Your roster is scored like Full GM: the best 13 seated in their best
 *   spots, starters, Star and Co-Stars counting most. Empty spots play as
 *   minimum-salary fillers. With 13, claiming someone replaces whoever your
 *   team misses least; a claim that wouldn't make your roster better is refused.
 * - Facilities, as in Full GM: the money you haven't spent builds them
 *   ($5 a Practice Gym, +1, up to $40 an Elite Campus, +5), added to your
 *   power and played in the playoffs.
 * - Players are season versions ("2009 Kobe Bryant"). Several versions of one
 *   player can come up in a month (only in Franchise), but never two on the
 *   board at once: 2011 Dwight Howard can come up only once 2010 Dwight is
 *   off the board. A version listed once (claimed or dropped) never comes back
 *   that month. A team has one version of a player at most.
 * - Power rankings are power, straight up. When the month ends, the top
 *   8 play a bracket of simulated best-of-seven series.
 */
import { COINS } from "@/domain/progression/coins";
import { ordinal } from "@/domain/ordinal";
import {
  FACILITY_TIERS as FACILITY_LADDER,
  facilityFor,
  gmTeamStrength,
  seatGm,
  GM_ROSTER_SIZE,
  type Facility,
} from "./fullGm";
import { bestEntries, versionEntries } from "@/domain/players/poolData";
import { poolEntryToPlayer } from "@/domain/types";
import { random, withSeed } from "@/domain/rng";
import { coachSeats, type Coach, type FranchiseCoachView } from "./franchiseCoach";
import type { Player } from "@/domain/types";

const HOUR = 60 * 60 * 1000;
/** A lot leaves the board this many hours after it's listed, at a random time in between. */
export const LOT_LIFE_HOURS = { min: 48, max: 72 } as const;
/** How many times its price drops while it's up, and by how much each time (a share of the price then). */
export const LOT_DROPS = { min: 3, max: 5, cut: { min: 0.15, max: 0.35 } } as const;

/** A lot's life on the board: when it leaves, and when and by how much its price drops. */
export interface LotSchedule {
  /** Hours after listing when it leaves the board. */
  leaveAtHours: number;
  /** In order: hours after listing, and what's left of the price after (0.65-0.85). */
  drops: { atHours: number; keep: number }[];
}

/** A lot's schedule, drawn from its id so the board, the claim and every visitor agree. */
export function lotSchedule(lotId: string): LotSchedule {
  return withSeed(`franchise-lot:${lotId}`, () => {
    const leaveAtHours = LOT_LIFE_HOURS.min + random("leave") * (LOT_LIFE_HOURS.max - LOT_LIFE_HOURS.min);
    const count = LOT_DROPS.min + Math.floor(random("count") * (LOT_DROPS.max - LOT_DROPS.min + 1));
    const drops = Array.from({ length: count }, () => ({
      atHours: random("at") * leaveAtHours,
      keep: 1 - (LOT_DROPS.cut.min + random("cut") * (LOT_DROPS.cut.max - LOT_DROPS.cut.min)),
    })).sort((x, y) => x.atHours - y.atHours);
    return { leaveAtHours, drops };
  });
}

export const START_MONEY = 50;
export const DAILY_MONEY = 10;
/** Per day of the month already gone when you join. */
export const LATE_MONEY = 5;

export type LotTier = "star" | "starter" | "role" | "bench";
/** Spots on the board: one head coach (whenever one is left to list) and the players. */
export const BOARD_SIZE = 10;
/** Players on the board: every spot but the head coach's. */
export const BOARD_PLAYERS = BOARD_SIZE - 1;
/** The least rating a lot can have: anyone lower never beats a minimum contract by enough to matter. */
export const LOT_MIN_RATING = 72;

export function tierOf(rating: number): LotTier {
  if (rating >= 91) return "star";
  if (rating >= 86) return "starter";
  if (rating >= 80) return "role";
  return "bench";
}

/** What a player of this rating is worth: $3 at 76, doubling about every 5 points ($42 at 95). */
export function fairPrice(rating: number): number {
  return Math.max(1, Math.round(3 * Math.exp((rating - 76) / 7.2)));
}

/** The price of a lot opened at `start`, at `now`: every drop so far taken off (never under $1). */
export function lotPrice(lotId: string, start: number, listedAt: string | number, now = Date.now()): number {
  const hours = (now - new Date(listedAt).getTime()) / HOUR;
  let price = start;
  for (const d of lotSchedule(lotId).drops) if (d.atHours <= hours) price = Math.max(1, Math.round(price * d.keep));
  return price;
}

/** Whether a lot has left the board (its leaving time has come). */
export function lotExpired(lotId: string, listedAt: string | number, now = Date.now()): boolean {
  return now - new Date(listedAt).getTime() >= lotSchedule(lotId).leaveAtHours * HOUR;
}

/** "1d 4h", "5h", "under 1h": how long a lot is sure to stay. */
export function leaveInLabel(hours: number): string {
  const h = Math.floor(hours);
  if (h < 1) return "under 1h";
  return h >= 24 ? `${Math.floor(h / 24)}d ${h % 24}h` : `${h}h`;
}

/** Hours until a lot could leave (0 once it's past LOT_LIFE_HOURS.min: it could go any time). */
export function hoursBeforeItCanLeave(listedAt: string | number, now = Date.now()): number {
  return Math.max(0, LOT_LIFE_HOURS.min - (now - new Date(listedAt).getTime()) / HOUR);
}

// ── Months and days (Eastern time, like the daily and weekly challenges) ──

function easternParts(at: Date): { y: number; m: number; d: number } {
  const [y, m, d] = at.toLocaleDateString("en-CA", { timeZone: "America/New_York" }).split("-").map(Number);
  return { y, m, d };
}

/** "2026-11" for the month (Eastern) this moment is in. */
export function franchiseMonth(at = new Date()): string {
  const { y, m } = easternParts(at);
  return `${y}-${String(m).padStart(2, "0")}`;
}

export function previousMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
}

/** 0 on the 1st of the month. */
export function dayOfMonth(at = new Date()): number {
  return easternParts(at).d - 1;
}

export function daysInMonth(month: string): number {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function monthName(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString("en-US", { month: "long", timeZone: "UTC" });
}

/** When the month ends: midnight Eastern starting the next month. */
export function monthEnd(month: string): Date {
  const [y, m] = month.split("-").map(Number);
  // Midnight Eastern is 04:00 or 05:00 UTC; find the first hour that's in the next month.
  for (let h = 3; h <= 6; h++) {
    const t = new Date(Date.UTC(m === 12 ? y + 1 : y, m === 12 ? 0 : m, 1, h));
    if (franchiseMonth(t) !== month) return t;
  }
  return new Date(Date.UTC(m === 12 ? y + 1 : y, m === 12 ? 0 : m, 1, 5));
}

/** Money a GM has: what they started with, plus their days, minus what they've spent. */
export function franchiseMoney(joinedDay: number, daysShown: number, spent: number): number {
  return START_MONEY + LATE_MONEY * joinedDay + DAILY_MONEY * Math.max(0, daysShown - 1) - spent;
}

// ── Players ────────────────────────────────────────────────────────

let everyone: Player[] | null = null;
let byKey: Map<string, Player> | null = null;
let bestOf: Map<number, Player> | null = null;

/** Real NBA players only: ids from 90000 up are movie characters and celebrities (the fun pools). */
export const isRealPlayer = (p: Pick<Player, "id">) => p.id < 90000;

/** A version's key on the board and on rosters: "id@season", or the id for a player without seasons. */
export const versionKey = (p: { id: number; season?: number | null }) =>
  p.season ? `${p.id}@${p.season}` : String(p.id);

/**
 * Every real NBA player version in the game, once each: "2003 Kobe Bryant" and
 * "2009 Kobe Bryant" are two (the board may show both; a version once listed
 * this month never comes back).
 */
export function franchisePlayers(): Player[] {
  if (!everyone) {
    everyone = versionEntries().map(poolEntryToPlayer).filter(isRealPlayer);
    byKey = new Map(everyone.map((p) => [versionKey(p), p]));
    bestOf = new Map(
      bestEntries()
        .map(poolEntryToPlayer)
        .filter(isRealPlayer)
        .map((p) => [p.id, p]),
    );
  }
  return everyone;
}

/**
 * A board or roster line's player: that season's version, or (for a line from
 * before seasons, or a version no pool has any more) the player at his best.
 */
export function franchisePlayer(id: number, season?: number | null): Player | null {
  franchisePlayers();
  return (season ? byKey?.get(`${id}@${season}`) : undefined) ?? byKey?.get(String(id)) ?? bestOf?.get(id) ?? null;
}

/**
 * Someone for an empty spot, of any quality: no version already listed this
 * month, and nobody with another version on the board right now (`onBoard`:
 * the player ids there).
 */
export function pickLotPlayer(
  listed: Set<string>,
  onBoard: Set<number>,
  rnd: () => number = Math.random,
): Player | null {
  const options = franchisePlayers().filter(
    (p) => p.rating >= LOT_MIN_RATING && !listed.has(versionKey(p)) && !onBoard.has(p.id),
  );
  if (options.length === 0) return null;
  return options[Math.floor(rnd() * options.length)];
}

/** An opening price: the player's worth, give or take a quarter (spotting the bargains is the skill). */
export function openingPrice(p: Player, rnd: () => number = Math.random): number {
  return Math.max(1, Math.round(fairPrice(p.rating) * (0.8 + rnd() * 0.45)));
}

// ── Power ─────────────────────────────────────────────────────

/** What an empty spot plays as (a minimum contract): 65 through December 2026. */
export const FILLER_RATING = 65;
/** From January 2027 an empty spot plays as a 50, so a cheap bench signing is worth more. */
export const FILLER_RATING_LOWER = 50;
export const FILLER_LOWER_FROM = "2027-01";

/** What an empty spot plays as in this Franchise month ("2027-01"); with no month, the original 65. */
export function fillerRating(month?: string): number {
  return month && month >= FILLER_LOWER_FROM ? FILLER_RATING_LOWER : FILLER_RATING;
}

function filler(i: number, rating: number): Player {
  return {
    id: -1000 - i,
    name: "Minimum contract",
    number: 0,
    positions: ["PG", "SG", "SF", "PF", "C"],
    era: "",
    teams: [],
    rating,
    accolades: [],
    categories: [],
  } as Player;
}

/** A roster seated for Full GM, empty spots played by fillers (as rated in `month`), with its coach's lift. */
export function franchiseSeats(players: Player[], month?: string, coach: Coach | null = null) {
  const full = [...players];
  for (let i = full.length; i < GM_ROSTER_SIZE; i++) full.push(filler(i, fillerRating(month)));
  return coachSeats(seatGm(full), coach);
}

/** A roster's Full GM strength on its own, empty spots played by fillers, lifted by its coach (and his team's chemistry). */
export function rosterScore(players: Player[], month?: string, coach: Coach | null = null): number {
  return Math.round(gmTeamStrength(franchiseSeats(players, month, coach), undefined, coach?.team) * 10) / 10;
}

/** A team's score: its roster (and coach) plus the facilities its unspent money builds. */
export function franchiseScore(players: Player[], moneyLeft = 0, month?: string, coach: Coach | null = null): number {
  return Math.round((rosterScore(players, month, coach) + facilityFor(moneyLeft).bonus) * 10) / 10;
}

/**
 * Triple Digits: a team's power (franchiseScore) at 100 or more. The first time each month a team gets there, it's
 * marked, paid COINS.FRANCHISE_CENTURY if it's the GM's first time ever (nothing after), and the
 * rest of the league hears about it; its power burns in fire colors while it stays there.
 */
export const CENTURY_POWER = 100;
export const isCentury = (power: number): boolean => power >= CENTURY_POWER;

/** The facilities this much money builds, and the next tier up (null at the top). */
export function franchiseFacility(moneyLeft: number): { now: Facility; next: Facility | null } {
  const now = facilityFor(moneyLeft);
  const next = FACILITY_LADDER.find((t) => t.min > moneyLeft) ?? null;
  return { now, next };
}

export interface ClaimPlan {
  /** The roster after the claim. */
  roster: Player[];
  /** Who makes way (when the roster was full). */
  cut: Player | null;
  before: number;
  after: number;
}

/**
 * What claiming `p` does to this roster: added to an open spot, or swapped
 * for whoever the team misses least. Null when it wouldn't make the team better.
 */
export function planClaim(roster: Player[], p: Player, month?: string, coach: Coach | null = null): ClaimPlan | null {
  if (roster.some((q) => q.id === p.id)) return null;
  const before = rosterScore(roster, month, coach);
  if (roster.length < GM_ROSTER_SIZE) {
    const after = rosterScore([...roster, p], month, coach);
    return after > before ? { roster: [...roster, p], cut: null, before, after } : null;
  }
  let best: ClaimPlan | null = null;
  roster.forEach((q, i) => {
    const next = [...roster.slice(0, i), p, ...roster.slice(i + 1)];
    const after = rosterScore(next, month, coach);
    if (!best || after > best.after) best = { roster: next, cut: q, before, after };
  });
  const plan = best as ClaimPlan | null;
  return plan && plan.after > before ? plan : null;
}

/**
 * What hiring `next` does for this roster, replacing `current` (or nobody).
 * Null when it wouldn't make the team better (the same coach included).
 */
export function planCoach(
  roster: Player[],
  current: Coach | null,
  next: Coach,
  month?: string,
): { before: number; after: number } | null {
  if (current?.id === next.id) return null;
  const before = rosterScore(roster, month, current);
  const after = rosterScore(roster, month, next);
  return after > before ? { before, after } : null;
}

/** The playoff seeds' pairings: 1v8, 4v5, 2v7, 3v6 (so 1 and 2 can only meet in the final). */
export const BRACKET_ORDER: [number, number][] = [
  [0, 7],
  [3, 4],
  [1, 6],
  [2, 5],
];

// ── Finished months ────────────────────────────────────────────────

/** How many teams make the month-end playoffs. */
export const FRANCHISE_PLAYOFF_TEAMS = 8;
/** How many finished months the Franchise page lists (a year). */
export const FRANCHISE_HISTORY_MONTHS = 12;

/** A player as the Franchise pages show him. */
export interface FranchisePlayerView {
  id: number;
  /** His season (a version); absent for a player without one. */
  season?: number;
  name: string;
  rating: number;
  positions: string[];
  teams: string[];
  number: number;
  era: string;
  /** What the team paid for him. */
  paid?: number;
}

/** One playoff series in a finished month. */
export interface BracketSeries {
  round: number;
  a: string;
  b: string;
  winner: string;
  result: string;
  /** Each game's score, `a`'s first (months finished from December 2026 on). */
  games?: { a: number; b: number }[];
}

/** One team in a finished month's final standings, as it ended the month. */
export interface FinalStanding {
  rank: number;
  userId: string;
  name: string;
  bot: boolean;
  score: number;
  /** The rest are saved for months finished from December 2026 on. */
  avatar?: string | null;
  money?: number;
  spent?: number;
  roster?: FranchisePlayerView[];
  /** The head coach (months finished from December 2026 on, once coaches came in). */
  coach?: FranchiseCoachView | null;
}

/** A finished month: final standings, the top-8 playoffs and the champion. */
export interface MonthResult {
  month: string;
  standings: FinalStanding[];
  bracket: BracketSeries[];
  champion: string | null;
}

/** What the playoffs pay, by how far a team got. */
export const FRANCHISE_PRIZES = [
  { label: "Champion", coins: COINS.FRANCHISE_CHAMPION },
  { label: "Finalist", coins: COINS.FRANCHISE_FINALIST },
  { label: "Semifinals", coins: COINS.FRANCHISE_SEMIFINAL },
  { label: "Quarterfinals", coins: COINS.FRANCHISE_QUARTERFINAL },
] as const;

/** Coins a team won in a finished month: by its playoff finish, 0 if it missed them. */
export function franchisePrize(id: string, bracket: BracketSeries[], champion: string | null): number {
  if (!bracket.some((s) => s.a === id || s.b === id)) return 0;
  if (id === champion) return COINS.FRANCHISE_CHAMPION;
  const rounds = Math.max(0, ...bracket.map((s) => s.round));
  const lostIn = bracket.find((s) => (s.a === id || s.b === id) && s.winner !== id)?.round ?? 0;
  if (lostIn === rounds) return COINS.FRANCHISE_FINALIST;
  if (lostIn === rounds - 1) return COINS.FRANCHISE_SEMIFINAL;
  return COINS.FRANCHISE_QUARTERFINAL;
}

/**
 * What a team's GM is told when a month is finished: where they placed in the month, how far they went in the
 * playoffs and what that paid, and who won the title ("Monthly Franchise, December 2026: lost in the Semifinals, +12,500
 * coins" / "Finished 1st of 21 · tylerb won the title."). `rank` is their place in the final standings (1 = first).
 */
export function franchiseFinishNote(
  month: string,
  id: string,
  rank: number,
  teams: number,
  bracket: BracketSeries[],
  champion: { id: string; name: string } | null,
): { title: string; body: string } {
  const label = monthLabel(month);
  const coins = franchisePrize(id, bracket, champion?.id ?? null);
  const paid = `+${coins.toLocaleString("en-US")} coins`;
  const place = `Finished ${ordinal(rank)} of ${teams} in the month`;
  const rounds = Math.max(0, ...bracket.map((s) => s.round));
  if (champion && champion.id === id)
    return { title: `You won the Monthly Franchise, ${label}: ${paid}`, body: `${place}, then won the playoffs.` };
  const titleLine = champion ? ` · ${champion.name} won the title.` : ".";
  const lostIn = bracket.find((s) => (s.a === id || s.b === id) && s.winner !== id)?.round;
  if (lostIn === undefined)
    return {
      title: `Monthly Franchise, ${label}: ${ordinal(rank)} of ${teams}`,
      body:
        bracket.length === 0
          ? "Too few teams for playoffs this month."
          : `Missed the playoffs (the top ${FRANCHISE_PLAYOFF_TEAMS} play)${titleLine}`,
    };
  const round = lostIn === rounds ? "in the Final" : `in the ${playoffRoundName(lostIn, rounds)}`;
  return { title: `Monthly Franchise, ${label}: lost ${round}, ${paid}`, body: `${place}${titleLine}` };
}

/** The playoff rounds' names, counted back from the final. */
export function playoffRoundName(round: number, rounds: number): string {
  if (round === rounds) return "Final";
  if (round === rounds - 1) return "Semifinals";
  return round === rounds - 2 ? "Quarterfinals" : `Round ${round}`;
}

/** "November 2026". */
export function monthLabel(month: string): string {
  return `${monthName(month)} ${month.slice(0, 4)}`;
}
