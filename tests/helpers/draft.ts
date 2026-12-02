/**
 * Starting-state builders for draft, simulation and mode tests: real players
 * from the content file, made-up players with their own ids, rosters, and a
 * finished draft to hand to a series sim.
 */
import assert from "node:assert/strict";
import playersData from "@/content/players.json";
import type { DraftState } from "@/domain/draft/draft";
import type { PlayerTrait } from "@/domain/modes/xfactor";
import type { Player, Roster, RosterEntry } from "@/domain/types";

const PLAYERS = playersData as (Player & { country?: string })[];

/** A real player from src/content/players.json, by name. */
export function realPlayer(name: string): Player & { country?: string } {
  const p = PLAYERS.find((x) => x.name === name);
  assert.ok(p, `fixture player missing: ${name}`);
  return p;
}

/** The first `n` real players after skipping `skip` (distinct players for big rosters). */
export function realPlayers(n: number, skip = 0): Player[] {
  return PLAYERS.slice(skip, skip + n);
}

export function entry(player: Player, paid = 5): RosterEntry {
  return { player, paid, userBid: paid, cpuBid: 0 };
}

/** A roster of real players by name, in slot order; null leaves the slot empty. */
export function namedRoster(...names: (string | null)[]): Roster {
  return names.map((n) => (n ? entry(realPlayer(n)) : null));
}

/** A roster of the given players, in slot order. */
export function rosterOf(players: (Player | null)[], paid = 0): Roster {
  return players.map((p) => (p ? entry(p, paid) : null));
}

let nextId = 950_000;
/**
 * A made-up player with a fresh id and a franchise of its own, so chemistry
 * stays out of the way unless a test gives two of them the same team.
 */
export function madeUpPlayer(rating: number, positions: string[], team?: string): Player {
  const id = nextId++;
  return {
    id,
    name: `Player ${id}`,
    number: 1,
    positions,
    era: "2020s",
    teams: [team ?? `Team ${id}`],
    rating,
    accolades: [],
    categories: [],
  };
}

/** A Blacktop three (guard, wing, big), every player at `rating` and in a natural slot. */
export function blacktopTeam(rating: number): Roster {
  return rosterOf([madeUpPlayer(rating, ["PG"]), madeUpPlayer(rating, ["SF"]), madeUpPlayer(rating, ["C"])]);
}

/** A full 13-man Full GM roster: five starters at `rating` in their natural slots, a bench 10 lower. */
export function gmTeam(rating: number, size = 13): Roster {
  const starters = ["PG", "SG", "SF", "PF", "C"].map((pos) => madeUpPlayer(rating, [pos]));
  const bench = Array.from({ length: size - 5 }, () => madeUpPlayer(rating - 10, ["SF"]));
  return rosterOf([...starters, ...bench]);
}

/** Five real players from five different franchises, each in a natural slot. */
export const NO_CHEM = ["Stephen Curry", "Dwyane Wade", "Kevin Durant", "Kevin Garnett", "Hakeem Olajuwon"];
/** A comparable five, also five different franchises, no overlap with NO_CHEM. */
export const OPPONENT = ["Isiah Thomas", "Devin Booker", "Dominique Wilkins", "Karl Malone", "Joel Embiid"];

/** A finished draft (phase "done") with these rosters, ready for a series sim. */
export function finishedDraft(
  user: Roster,
  cpu: Roster,
  opts: {
    rules?: DraftState["rules"];
    category?: string;
    economyBudget?: number;
    traits?: Record<number, PlayerTrait>;
    budgets?: { user: number; cpu: number };
  } = {},
): DraftState {
  return {
    category: opts.category ?? "hall-of-fame",
    pool: [],
    queue: [],
    currentPlayer: null,
    userBudget: opts.budgets?.user ?? 3,
    cpuBudget: opts.budgets?.cpu ?? 3,
    userRoster: user,
    cpuRoster: cpu,
    phase: "done",
    reveal: null,
    pendingEntry: null,
    placementOptions: null,
    tieCounts: {},
    autoAward: null,
    history: [],
    humans: ["user"],
    pendingSide: null,
    difficulty: "starter",
    rules: opts.rules,
    economyBudget: opts.economyBudget,
    ...(opts.traits ? { xfactor: { traits: opts.traits } } : {}),
  };
}

/** Every player on `roster` carries trait `id`, firing `chance`% of games. */
export function traitsFor(roster: Roster, id: string, chance: number): Record<number, PlayerTrait> {
  const out: Record<number, PlayerTrait> = {};
  for (const e of roster) if (e) out[e.player.id] = { id, chance };
  return out;
}

export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** Seeds "<prefix>-0" … "<prefix>-<n-1>", for running a seeded sim many times. */
export const seeds = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}-${i}`);
