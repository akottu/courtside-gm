/**
 * Locker Room: the standard $25 draft, where who you put together counts as
 * much as how good they are. On top of the usual chemistry, a roster earns
 * bonuses (in team power) for what its players have in common, and pays for
 * too many stars:
 *
 *  - Teammates: two players who played together, from their seasons in all
 *    the pools (src/domain/players/tenure). For a player with no seasons, two
 *    who played for the same franchise in the same decade, beyond their main
 *    team (main-team chemistry already counts those).
 *  - Same team, same season: two season versions from the same team's same
 *    season (counts instead of career teammates).
 *  - Famous duos and rivals turned teammates: pairs from short lists.
 *  - Era squad: all five from one decade.
 *  - Ring culture: three or more champions.
 *  - Clutch: a Finals MVP.
 *  - Defensive anchor: a DPOY takes power off the other team.
 *    (For a season version, these are what he won that season: a 1980
 *    Kareem is a champion, a 1975 one isn't.)
 *  - True five: every player at his own first position.
 *  - Bargains: a player rated 85+ won for $3 or less.
 *  - Too many cooks: each player rated 95+ past the third costs power.
 *
 * In single-franchise pools (as for chemistry) only real teammates count.
 */
import type { Adjustment } from "@/domain/draft/adjustments";
import { isSingleFranchisePool } from "@/domain/draft/chemistry";
import { hasSeasons, teammatesOn } from "@/domain/players/tenure";
import { ROSTER_POSITIONS, ROSTER_SIZE, type Player, type Roster, type RosterEntry } from "@/domain/types";

export const LOCKER_ROOM_MODE = "locker-room";

/** Each bonus's size, in team power (a point of a player's rating is a fifth of a point). */
export const LOCKER = {
  TEAMMATES: 0.4,
  SAME_SEASON: 0.8,
  DUO: 1,
  RIVALS: 0.6,
  ERA_SQUAD: 1,
  RINGS: 0.8,
  RINGS_NEEDED: 3,
  CLUTCH: 0.5,
  ANCHOR: 0.6,
  TRUE_FIVE: 0.8,
  BARGAIN: 0.4,
  BARGAIN_MAX_PRICE: 3,
  BARGAIN_MIN_RATING: 85,
  COOKS: 1,
  STAR_RATING: 95,
  STARS_ALLOWED: 3,
} as const;

/** Famous duos (player ids, as in players.json and the pools). */
export const FAMOUS_DUOS: readonly [number, number, string][] = [
  [1, 28, "Jordan & Pippen"],
  [23, 22, "Stockton & Malone"],
  [11, 12, "Shaq & Kobe"],
  [10, 52, "Duncan & Parker"],
  [10, 51, "Duncan & Ginobili"],
  [52, 51, "Parker & Ginobili"],
  [17, 63, "Splash Brothers"],
  [17, 62, "Curry & Draymond"],
  [6, 3, "Magic & Kareem"],
  [7, 266, "Bird & McHale"],
  [7, 267, "Bird & Parish"],
  [2, 20, "LeBron & Wade"],
  [2, 50, "LeBron & Kyrie"],
  [16, 48, "KD & Westbrook"],
  [24, 344, "Isiah & Dumars"],
  [59, 358, "Payton & Kemp"],
  [34, 82, "Nash & Amar'e"],
  [8, 304, "Jokic & Murray"],
  [9, 110, "Giannis & Middleton"],
  [46, 166, "Tatum & Brown"],
  [27, 69, "Lob City"],
  [15, 31, "West & Baylor"],
  [89, 91, "Clyde & Willis"],
];

/** Rivals turned teammates. */
export const RIVALS: readonly [number, number, string][] = [
  [6, 7, "Magic & Bird"],
  [5, 4, "Russell & Wilt"],
  [1, 24, "Jordan & Isiah"],
  [2, 17, "LeBron & Curry"],
  [12, 60, "Kobe & Pierce"],
  [13, 29, "Hakeem & Robinson"],
  [30, 58, "Ewing & Reggie"],
  [11, 13, "Shaq & Hakeem"],
  [16, 2, "KD & LeBron"],
];

export interface LockerBonus {
  /** Stable id, for keys and tests ("duo:1-28", "rings"). */
  id: string;
  label: string;
  /** Team power: + for a bonus, − for too many cooks. The anchor's is what it takes off the other team. */
  power: number;
  /** Defensive anchor: its power comes off the other team instead. */
  againstOpponent?: boolean;
  /** Who earned it (the anchor: the DPOY himself), and how each one's line reads on his card. */
  players: number[];
  items: Record<number, string>;
}

const decadeOf = (era: string) => Number(era.slice(0, 4)) || 0;
/** The decades a player's era spans ("1990s-2000s" → 1990, 2000). */
function decades(p: Player): number[] {
  const [from, to = from] = p.era.split("-");
  const a = decadeOf(from);
  const b = decadeOf(to) || a;
  const out: number[] = [];
  for (let d = a; d <= b && d > 0; d += 10) out.push(d);
  return out;
}
/** A season version's honours that season (src/content/seasonAwards); a player without one, his career's. */
const honours = (p: Player) => (p.season !== undefined ? (p.seasonAccolades ?? []) : p.accolades);
const has = (p: Player, pattern: RegExp) => honours(p).some((a) => pattern.test(a));
/** An award as accolades write it, once or more ("Champion", "4x Champion"), not a description ("DPOY candidate"). */
const award = (label: string) => new RegExp(`^(\\d+x )?${label}$`);
const pairKey = (a: number, b: number) => `${Math.min(a, b)}-${Math.max(a, b)}`;
/** Who earned a bonus, each with the same line on his card. */
const each = (players: Player[], item: string) => ({
  players: players.map((p) => p.id),
  items: Object.fromEntries(players.map((p) => [p.id, item])),
});
/** A pair's bonus, each line naming the other one ("Teammates with Magic Johnson"). */
const both = (a: Player, b: Player, item: (other: Player) => string) => ({
  players: [a.id, b.id],
  items: { [a.id]: item(b), [b.id]: item(a) },
});

/** The bonuses a roster has earned so far (a partial roster earns what it can already show). */
export function lockerRoomBonuses(roster: Roster, category?: string): LockerBonus[] {
  const entries = roster.filter((e): e is RosterEntry => e !== null);
  const players = entries.map((e) => e.player);
  const ids = new Set(players.map((p) => p.id));
  const out: LockerBonus[] = [];

  // Duos and rivals, from their lists.
  const listed = new Set<string>();
  for (const [a, b, name] of FAMOUS_DUOS)
    if (ids.has(a) && ids.has(b)) {
      listed.add(pairKey(a, b));
      out.push({
        id: `duo:${pairKey(a, b)}`,
        label: `Famous duo: ${name}`,
        power: LOCKER.DUO,
        ...each(
          players.filter((p) => p.id === a || p.id === b),
          `Famous duo: ${name}`,
        ),
      });
    }
  for (const [a, b, name] of RIVALS)
    if (ids.has(a) && ids.has(b)) {
      listed.add(pairKey(a, b));
      out.push({
        id: `rivals:${pairKey(a, b)}`,
        label: `Rivals united: ${name}`,
        power: LOCKER.RIVALS,
        ...each(
          players.filter((p) => p.id === a || p.id === b),
          `Rivals united: ${name}`,
        ),
      });
    }

  // Teammates. In a single-franchise pool everyone shares the franchise, so only real teammates count there.
  const oneFranchise = isSingleFranchisePool(category);
  {
    for (let i = 0; i < players.length; i++)
      for (let j = i + 1; j < players.length; j++) {
        const [a, b] = [players[i], players[j]];
        if (a.id === b.id || listed.has(pairKey(a.id, b.id))) continue;
        const sameSeason = a.season !== undefined && a.season === b.season && a.teams[0] === b.teams[0];
        if (sameSeason) {
          out.push({
            id: `season:${pairKey(a.id, b.id)}`,
            label: `Same team, same season: ${a.name} & ${b.name}`,
            power: LOCKER.SAME_SEASON,
            ...both(a, b, (o) => `Same season with ${o.name}`),
          });
          continue;
        }
        // Teammates: stints on the same team whose years overlap (src/domain/players/tenure).
        if (hasSeasons(a.id) && hasSeasons(b.id)) {
          const together = teammatesOn(a.id, b.id);
          if (together)
            out.push({
              id: `mates:${pairKey(a.id, b.id)}`,
              label: `Teammates: ${a.name} & ${b.name} (${together.team})`,
              power: LOCKER.TEAMMATES,
              ...both(a, b, (o) => `Teammates with ${o.name}`),
            });
          continue;
        }
        // A player with no seasons to go on: the same franchise in the same decade, beyond their main team
        // (main-team chemistry already counts two whose main team is the same).
        if (oneFranchise || (a.teams[0] && a.teams[0] === b.teams[0])) continue;
        const shared = a.teams.find((t) => b.teams.includes(t));
        const overlap = decades(a).some((d) => decades(b).includes(d));
        if (shared && overlap)
          out.push({
            id: `mates:${pairKey(a.id, b.id)}`,
            label: `${shared} in the same era: ${a.name} & ${b.name}`,
            power: LOCKER.TEAMMATES,
            ...both(a, b, (o) => `${shared} with ${o.name}`),
          });
      }
  }

  if (players.length === ROSTER_SIZE) {
    const first = decadeOf(players[0].era);
    if (first > 0 && players.every((p) => decadeOf(p.era) === first))
      out.push({
        id: "era",
        label: `Era squad: all ${first}s players`,
        power: LOCKER.ERA_SQUAD,
        ...each(players, `Era squad (${first}s)`),
      });
    if (roster.every((e, i) => e && e.player.positions[0] === ROSTER_POSITIONS[i]))
      out.push({
        id: "true-five",
        label: "True five: everyone at his own position",
        power: LOCKER.TRUE_FIVE,
        ...each(players, "True five"),
      });
  }

  const champions = players.filter((p) => has(p, award("Champion")));
  if (champions.length >= LOCKER.RINGS_NEEDED)
    out.push({
      id: "rings",
      label: `Ring culture: ${champions.length} champions`,
      power: LOCKER.RINGS,
      ...each(champions, `Ring culture (${champions.length} champions)`),
    });
  const closer = players.find((p) => has(p, award("Finals MVP")));
  if (closer)
    out.push({
      id: "clutch",
      label: `Clutch: ${closer.name}, Finals MVP`,
      power: LOCKER.CLUTCH,
      ...each([closer], "Clutch (Finals MVP)"),
    });
  const anchor = players.find((p) => has(p, award("DPOY")));
  if (anchor)
    out.push({
      id: "anchor",
      label: `Defensive anchor: ${anchor.name} takes ${LOCKER.ANCHOR} off their power`,
      power: LOCKER.ANCHOR,
      againstOpponent: true,
      ...each([anchor], `${anchor.name}'s defense (DPOY)`),
    });

  for (const e of entries)
    if (!e.auto && e.paid <= LOCKER.BARGAIN_MAX_PRICE && e.player.rating >= LOCKER.BARGAIN_MIN_RATING)
      out.push({
        id: `bargain:${e.player.id}`,
        label: `Bargain: ${e.player.name} for $${e.paid}`,
        power: LOCKER.BARGAIN,
        ...each([e.player], `Bargain ($${e.paid})`),
      });

  const stars = players.filter((p) => p.rating >= LOCKER.STAR_RATING);
  if (stars.length > LOCKER.STARS_ALLOWED)
    out.push({
      id: "cooks",
      label: `Too many cooks: ${stars.length} players rated ${LOCKER.STAR_RATING}+`,
      power: -LOCKER.COOKS * (stars.length - LOCKER.STARS_ALLOWED),
      ...each(stars, `Too many cooks (${stars.length} stars)`),
    });
  return out;
}

/** A team-power amount as points on players' ratings: a point of power is a point on each of the five. */
const toPoints = (power: number, players: number) => Math.round(((power * ROSTER_SIZE) / players) * 10) / 10;

/**
 * Each side's Locker Room bonuses as lines on its players' cards, next to out
 * of position and chemistry: a bonus's power split, as rating points, among
 * the players who earned it. The other side's defensive anchor comes off each
 * of this side's players. Indexed by roster spot; an open spot has none.
 */
export function lockerRoomSeatAdjustments(state: { userRoster: Roster; cpuRoster: Roster; category: string }): {
  user: Adjustment[][];
  cpu: Adjustment[][];
} {
  const user = lockerRoomBonuses(state.userRoster, state.category);
  const cpu = lockerRoomBonuses(state.cpuRoster, state.category);
  const lines = (roster: Roster, own: LockerBonus[], theirs: LockerBonus[]): Adjustment[][] => {
    const seated = roster.filter(Boolean).length;
    return roster.map((e) => {
      if (!e) return [];
      const id = e.player.id;
      const mine = own
        .filter((b) => !b.againstOpponent && b.items[id])
        .map((b) => ({ label: b.items[id], amount: toPoints(b.power, b.players.length) }));
      const against = theirs
        .filter((b) => b.againstOpponent)
        .map((b) => ({ label: `Against ${b.items[b.players[0]]}`, amount: -toPoints(b.power, seated) }));
      return [...mine, ...against];
    });
  };
  return { user: lines(state.userRoster, user, cpu), cpu: lines(state.cpuRoster, cpu, user) };
}

/** What a roster's bonuses add to its own power (the anchor aside). */
export const ownBonus = (bonuses: readonly LockerBonus[]) =>
  bonuses.filter((b) => !b.againstOpponent).reduce((sum, b) => sum + b.power, 0);
/** What a roster's defensive anchor takes off the other team. */
export const anchorPenalty = (bonuses: readonly LockerBonus[]) =>
  bonuses.filter((b) => b.againstOpponent).reduce((sum, b) => sum + b.power, 0);

/** Each side's Locker Room adjustment to its power: its own bonuses, less the other side's anchor. */
export function lockerRoomAdjust(state: { userRoster: Roster; cpuRoster: Roster; category: string }): {
  user: number;
  cpu: number;
} {
  const user = lockerRoomBonuses(state.userRoster, state.category);
  const cpu = lockerRoomBonuses(state.cpuRoster, state.category);
  return { user: ownBonus(user) - anchorPenalty(cpu), cpu: ownBonus(cpu) - anchorPenalty(user) };
}

/** A roster with this player in an open spot: his own position's if it's open, else the first open one. */
function withPlayer(roster: Roster, player: Player, paid: number): Roster {
  const next = [...roster];
  const own = ROSTER_POSITIONS.indexOf(player.positions[0] as (typeof ROSTER_POSITIONS)[number]);
  const slot = own >= 0 && !next[own] ? own : next.findIndex((e) => e === null);
  if (slot < 0) return roster;
  next[slot] = { player, paid, userBid: 0, cpuBid: 0 };
  return next;
}

/**
 * What winning this player would do to a roster's bonuses: the ones he'd add
 * (or, for too many cooks, change) and the change in its power. Bargains are
 * left out: they depend on the price.
 */
export function lockerRoomGain(
  roster: Roster,
  player: Player,
  category?: string,
): { added: LockerBonus[]; change: number } {
  const before = lockerRoomBonuses(roster, category).filter((b) => !b.id.startsWith("bargain:"));
  const after = lockerRoomBonuses(withPlayer(roster, player, Infinity), category).filter(
    (b) => !b.id.startsWith("bargain:"),
  );
  const had = new Map(before.map((b) => [b.id, b.power]));
  const added = after.filter((b) => had.get(b.id) !== b.power);
  const total = (list: LockerBonus[]) => list.reduce((sum, b) => sum + b.power, 0);
  return { added, change: total(after) - total(before) };
}
