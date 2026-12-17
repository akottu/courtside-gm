/**
 * Franchise of the Month's head coach, the 14th spot. A coach has a rating
 * and one style: the part of the roster he lifts, by coachBoost(rating) rating
 * points each (about +1 from a 70 coach to +4 from a 99). Each style lifts
 * about as much of the team's weight as the others: two starters (Pace &
 * Space, Triangle, Defense), the bench (Development), the Star (Star Power),
 * or all five starters at half (Motion). He comes up on the board like a
 * player, at most one at a time; signing one replaces the coach you had.
 * The coaches are in src/content/coaches.ts.
 */
import { COACHES } from "@/content/coaches";
import { coachChemistry } from "@/domain/draft/chemistry";
import type { Player, RosterEntry } from "@/domain/types";
import { designateStars } from "./fullGm";

export type CoachStyle = "pace" | "triangle" | "defense" | "development" | "star" | "motion";

export interface Coach {
  /** "phil-jackson": the id lots and teams store. */
  id: string;
  name: string;
  /** 70-99. */
  rating: number;
  style: CoachStyle;
  /** The team he's best known for: his colors on the board. */
  team: string;
}

/**
 * Each style: its name, what it lifts, the same in a few words (`short`, for
 * one line on a board card or roster row), and the share of the boost each
 * lifted player gets.
 */
export const COACH_STYLES: Record<CoachStyle, { label: string; lifts: string; short: string; share: number }> = {
  pace: { label: "Pace & Space", lifts: "your starting guards", short: "starting guards", share: 1 },
  triangle: { label: "Triangle", lifts: "your starting wings", short: "starting wings", share: 1 },
  defense: { label: "Defense", lifts: "your starting bigs", short: "starting bigs", share: 1 },
  development: { label: "Development", lifts: "your bench", short: "the bench", share: 1 },
  star: { label: "Star Power", lifts: "your Star", short: "your Star", share: 1 },
  motion: { label: "Motion", lifts: "all five starters, at half", short: "all 5 starters", share: 0.5 },
};

/** A style's lift in a few words ("starting guards"); unknown styles say nothing. */
export const liftsShort = (style: string): string => COACH_STYLES[style as CoachStyle]?.short ?? "";

const byId = new Map(COACHES.map((c) => [c.id, c]));

/** A coach by id, or null. */
export function coachById(id: string | null | undefined): Coach | null {
  return (id && byId.get(id)) || null;
}

/** Every coach. */
export const allCoaches = (): readonly Coach[] => COACHES;

/** Rating points a coach adds to each player his style lifts: +1.0 at 70, +3.9 at 99. */
export function coachBoost(rating: number): number {
  return Math.max(0, Math.round(rating - 60) / 10);
}

/** The seats a style lifts on a seated Full GM roster (0-4 the starters PG to C, 5 on the bench). */
export function liftedSeats(style: CoachStyle, seated: (RosterEntry | null)[]): number[] {
  switch (style) {
    case "pace":
      return [0, 1];
    case "triangle":
      return [1, 2];
    case "defense":
      return [3, 4];
    case "development":
      return seated.map((_, i) => i).filter((i) => i >= 5);
    case "star":
      return [designateStars(seated).starIndex];
    case "motion":
      return [0, 1, 2, 3, 4];
  }
}

/**
 * Rating points a coach adds to each player his style reaches on this roster: his boost, worked from his rating plus
 * his own chemistry with the players from his team (coachChemistry), times his style's share.
 */
export function coachLift(coach: Coach, players: readonly Pick<Player, "teams">[]): number {
  return coachBoost(coach.rating + coachChemistry(players, coach.team)) * COACH_STYLES[coach.style].share;
}

/** A seated roster with the coach's lift on the players his style reaches (unchanged with no coach). */
export function coachSeats(seated: (RosterEntry | null)[], coach: Coach | null): (RosterEntry | null)[] {
  if (!coach) return seated;
  const lift = coachLift(
    coach,
    seated.flatMap((e) => (e ? [e.player] : [])),
  );
  const seats = new Set(liftedSeats(coach.style, seated));
  return seated.map((e, i) =>
    e && seats.has(i) ? { ...e, player: { ...e.player, rating: Math.round((e.player.rating + lift) * 10) / 10 } } : e,
  );
}

/** A coach's opening price: what a player 8 points below his rating is worth, give or take a quarter. */
export function coachOpeningPrice(coach: Coach, fairPrice: (rating: number) => number, rnd: () => number): number {
  return Math.max(1, Math.round(fairPrice(coach.rating - 8) * (0.8 + rnd() * 0.45)));
}

/**
 * The coach for the board's coach spot: one not yet listed this month
 * (`listed`: coach ids), or, once all have been, one listed but never hired
 * (`hired`: coach ids claimed this month). Null only when every coach has been hired.
 */
export function pickLotCoach(listed: Set<string>, rnd: () => number, hired: Set<string> = listed): Coach | null {
  const fresh = COACHES.filter((c) => !listed.has(c.id));
  const options = fresh.length ? fresh : COACHES.filter((c) => !hired.has(c.id));
  return options.length ? options[Math.floor(rnd() * options.length)] : null;
}

/** A coach as the Franchise pages show him. */
export interface FranchiseCoachView {
  id: string;
  name: string;
  rating: number;
  style: CoachStyle;
  /** "Triangle". */
  styleLabel: string;
  /** "your starting wings". */
  lifts: string;
  /** Rating points each lifted player gets (with his chemistry, on his team's roster). */
  boost: number;
  /** His own chemistry with the players from his team on the roster (0 with none, or no roster given). */
  chemistry: number;
  team: string;
  /** What the team paid for him. */
  paid?: number;
}

/** A coach as shown; `players`: his team's roster, for his chemistry and the lift it makes (none: on the board). */
export function coachView(c: Coach, paid?: number, players: readonly Pick<Player, "teams">[] = []): FranchiseCoachView {
  return {
    id: c.id,
    name: c.name,
    rating: c.rating,
    style: c.style,
    styleLabel: COACH_STYLES[c.style].label,
    lifts: COACH_STYLES[c.style].lifts,
    boost: Math.round(coachLift(c, players) * 10) / 10,
    chemistry: coachChemistry(players, c.team),
    team: c.team,
    ...(paid !== undefined ? { paid } : {}),
  };
}
