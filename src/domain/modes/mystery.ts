/**
 * Mystery mode: players are hidden until they're won (or passed back into
 * the pool), and you can spend budget on hints about the one up for bid.
 * Shared by the solo mode (app/mystery) and head-to-head matches, where the
 * server keeps the real draft private and players only ever see a masked
 * copy plus the hints they bought themselves.
 */
import type { DraftState } from "@/domain/draft/draft";
import { getTier } from "@/domain/players/tiers";
import type { Player } from "@/domain/types";

/** What each hint costs, in budget dollars. */
export const HINT_COSTS = {
  position: 1, // primary position (PG/SG/SF/PF/C)
  era: 1, // era (2020s, 1990s…)
  team: 1, // primary team
  tier: 2, // tier (Bronze/Silver/Gold/Diamond)
  rating: 3, // exact rating
} as const;

export type HintType = keyof typeof HINT_COSTS;
export const HINT_TYPES = Object.keys(HINT_COSTS) as HintType[];

export function isHintType(v: unknown): v is HintType {
  return typeof v === "string" && (HINT_TYPES as string[]).includes(v);
}

/** What the hints bought so far have revealed about the player up for bid. */
export interface RevealedHints {
  position?: string;
  era?: string;
  team?: string;
  tier?: string;
  /** Color for the tier (or rating), once either is known. */
  tierColor?: string;
  rating?: number;
  /** Jersey number, shown on the silhouette once the team and tier/rating are known. */
  number?: number;
}

/** The facts one hint reveals. */
export function revealHint(player: Player, hint: HintType): RevealedHints {
  const tier = getTier(player.rating);
  switch (hint) {
    case "position":
      return { position: player.positions[0] };
    case "era":
      return { era: player.era };
    case "team":
      return { team: player.teams[0] };
    case "tier":
      return { tier: tier.name, tierColor: tier.color, number: player.number };
    case "rating":
      return { rating: player.rating, tier: tier.name, tierColor: tier.color, number: player.number };
  }
}

/** Everything revealed by a set of hints. */
export function revealAll(player: Player, hints: Partial<Record<HintType, boolean>>): RevealedHints {
  return HINT_TYPES.filter((h) => hints[h]).reduce<RevealedHints>(
    (acc, h) => ({ ...acc, ...revealHint(player, h) }),
    {},
  );
}

/** Which hints a set of revealed facts already covers (so they aren't bought twice). */
export function hintsBought(r: RevealedHints): Record<HintType, boolean> {
  return {
    position: r.position !== undefined,
    era: r.era !== undefined,
    team: r.team !== undefined,
    tier: r.tier !== undefined,
    rating: r.rating !== undefined,
  };
}

/** A stand-in for a player nobody's allowed to see yet. */
function masked(i: number): Player {
  return {
    id: -(i + 1),
    name: "Mystery Player",
    number: 0,
    positions: [],
    era: "",
    teams: [],
    rating: 0,
    accolades: [],
    categories: [],
  };
}

/**
 * The copy of a head-to-head Mystery draft that players can read: the player
 * up for bid, everyone still to come and the pool list are masked. Players
 * already decided (rosters, history, the last reveal) stay as they are,
 * since everyone has seen them.
 */
export function redactState(state: DraftState): DraftState {
  return {
    ...state,
    currentPlayer: state.currentPlayer ? masked(0) : null,
    queue: state.queue.map((_, i) => masked(i + 1)),
    pool: state.pool.map((_, i) => masked(i + 100)),
  };
}
