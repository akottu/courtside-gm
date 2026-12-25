import { chemistryBonuses } from "@/domain/draft/chemistry";
import type { GameRecord, SavedRosterSlot } from "@/domain/gameRecord";
import { MODE_CATALOG } from "@/domain/modes/catalog";
import { designateStars, GM_POSITIONS, gmImpact, gmPenalty, seatGm } from "@/domain/modes/fullGm";
import { BLACKTOP_POSITIONS } from "@/domain/modes/blacktop";
import { ceilingOf } from "@/domain/players/poolCeiling";
import { POOL_CEILINGS } from "@/domain/players/poolIndex.generated";
import { playerFor } from "@/domain/modes/savedGame";
import { isDailyDraft } from "@/domain/site/activityFeed";
import { categoryName, isHeadToHead } from "@/domain/simulation/stats";
import type { Player, RosterEntry } from "@/domain/types";
import { GROUP_GAME_MODE } from "@/domain/pvp/groupGames";
import { currentModeWeek, easternDay, modeWeekDay } from "./modeOfTheWeek";
import { COACH, type Adjustment } from "@/domain/draft/adjustments";
import { coachById, coachView, liftedSeats } from "@/domain/modes/franchiseCoach";

/**
 * A GM's best teams on their profile: the highest-rated lineup they've drafted
 * in each mode they've played, against the CPU or other GMs (a head-to-head
 * game counts in the mode its match was played in, a group game's series in
 * the group's mode), and against the CPU in the Daily Draft, the Weekly
 * Challenge and the Mode of the Week. Highest rated, won or lost (the card says
 * which). Franchise of the Month is added beside these from its own tables
 * (bestFranchiseMonth).
 */
export interface BestLineup {
  /** "daily", "weekly", "mode-week", or the mode's id ("standard", "full-gm"…). */
  key: string;
  label: string;
  /** Where it came from: the pool, and the day or week. */
  sub: string;
  game: GameRecord;
  /** How far its rating fell short of its pool's ceiling (negative: it beat it); null for a pool that's gone. */
  belowCeiling: number | null;
}

/**
 * The mode a game was played in: games.mode, where "cpu" (and rows from before
 * modes) is Standard, a head-to-head game is its match's mode (match_mode;
 * Standard on an old row no match was found for), and a group game's series is
 * the group's mode (match_mode: "playoff-run", "group-gauntlet"…).
 */
export const modeIdOf = (g: Pick<GameRecord, "mode" | "match_mode">): string => {
  if (isHeadToHead(g)) return g.match_mode ?? "standard";
  if (isGroupGameRow(g)) return g.match_mode ?? "playoff-run";
  return !g.mode || g.mode === "cpu" ? "standard" : g.mode;
};

/** A group game's series saved as the player's own game (src/domain/pvp/groupGames). */
export const isGroupGameRow = (g: Pick<GameRecord, "mode">): boolean => g.mode === GROUP_GAME_MODE;

/** Played against other GMs: head to head, or a group game's series. */
const vsGms = (g: GameRecord) => isHeadToHead(g) || isGroupGameRow(g);

/** A game on its week's Mode of the Week draft: that week's mode, on that day's pool. */
export function isModeOfTheWeekGame(g: Pick<GameRecord, "mode" | "category" | "played_at">): boolean {
  const at = new Date(g.played_at);
  const week = currentModeWeek(at);
  return modeIdOf(g) === week.mode && g.category === modeWeekDay(week, easternDay(at)).pool;
}

const DAY = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" });
const dayOf = (iso: string) => DAY.format(new Date(iso));

/** The best five's (Blacktop: three's) average in a game's pool (src/domain/players/poolCeiling). */
const ceilingFor = (g: GameRecord) => ceilingOf(g.category, modeIdOf(g) === "blacktop" ? 3 : 5);
/** The highest ceiling of any pool: a game from a pool that's gone is measured against it. */
const TOP_CEILING = Math.max(...Object.values(POOL_CEILINGS).map((c) => c[1]));

/**
 * How good a game's team was for its pool: its rating against the pool's
 * ceiling (higher is better), so a strong team from a weak pool can beat a
 * slightly higher-rated one from a pool of all-time greats.
 */
const versusPool = (g: GameRecord) => Number(g.user_avg_rating) - (ceilingFor(g) ?? TOP_CEILING);

/** The best of these games against its pool (the newest among equals, as games come newest first). */
function best(games: GameRecord[]): GameRecord | null {
  let top: GameRecord | null = null;
  for (const g of games) if (!top || versusPool(g) > versusPool(top)) top = g;
  return top;
}

export function bestLineups(games: readonly GameRecord[]): BestLineup[] {
  // Head-to-head games count in their mode's slide once their mode is known (kept in
  // the games' newest-first order, which best() relies on for ties).
  // A resigned game (a loss with a half-drafted roster) is never anyone's best team.
  const drafted = games.filter(
    (g) => (g.user_roster ?? []).length > 0 && !g.resigned && (!isHeadToHead(g) || g.match_mode),
  );
  const cpu = drafted.filter((g) => !vsGms(g));
  const out: BestLineup[] = [];
  const add = (key: string, label: string, pick: GameRecord[], sub: (g: GameRecord) => string) => {
    const g = best(pick);
    const ceiling = g && ceilingFor(g);
    if (g)
      out.push({
        key,
        label,
        sub: sub(g),
        game: g,
        belowCeiling: ceiling ? Math.round((ceiling - Number(g.user_avg_rating)) * 10) / 10 : null,
      });
  };
  const where = (g: GameRecord) =>
    `${categoryName(g.category)} · ${dayOf(g.played_at)}${vsGms(g) && g.opponent_name ? ` · vs ${g.opponent_name}` : isHeadToHead(g) ? " · vs a GM" : ""}`;
  const modeName = (id: string) => MODE_CATALOG.find((m) => m.id === id)?.name ?? id;
  const inMode = (id: string) => drafted.filter((g) => !g.challenge_week && modeIdOf(g) === id);
  // Standard first, then the daily and weekly ones, then every other mode in the catalog's order.
  add("standard", "Standard", inMode("standard"), where);
  add(
    "daily",
    "Daily Draft",
    cpu.filter((g) => isDailyDraft({ ...g, mode: g.mode ?? "cpu", challenge_week: g.challenge_week ?? null })),
    where,
  );
  add(
    "weekly",
    "Weekly Challenge",
    cpu.filter((g) => g.challenge_week),
    (g) => `${categoryName(g.category)} · ${g.challenge_week}`,
  );
  add(
    "mode-week",
    "Mode of the Week",
    cpu.filter((g) => !g.challenge_week && isModeOfTheWeekGame(g)),
    (g) => `${modeName(modeIdOf(g))} · ${where(g)}`,
  );
  for (const m of MODE_CATALOG) if (m.id !== "standard") add(m.id, m.name, inMode(m.id), where);
  return out;
}

/**
 * A best team against its pool, for its header: "2.4 below the pool's top 5",
 * "0.6 above the pool's top 3" (Blacktop), "Matches the pool's top 5"; null
 * when its pool is gone.
 */
export function vsPoolLine(l: Pick<BestLineup, "belowCeiling" | "game">): string | null {
  if (l.belowCeiling === null) return null;
  const top = `the pool's top ${modeIdOf(l.game) === "blacktop" ? 3 : 5}`;
  if (l.belowCeiling === 0) return `Matches ${top}`;
  return `${Math.abs(l.belowCeiling).toFixed(1)} ${l.belowCeiling > 0 ? "below" : "above"} ${top}`;
}

/** "Won 4–2", "Lost 3–4". */
export function resultLine(g: Pick<GameRecord, "user_won" | "series_result">): string {
  const raw = g.series_result ?? "";
  // A one-game mode (Blacktop) saves "1-0": the result is just the win or loss.
  const score = raw === "1-0" || raw === "0-1" ? "" : raw.replace("-", "–");
  return `${g.user_won ? "Won" : "Lost"}${score ? ` ${score}` : ""}`;
}

/** One player in a lineup as the profile shows him: his spot, price, position penalty, chemistry and Full GM role. */
export interface LineupSeat {
  player: Player;
  label: string;
  paid: number;
  penalty: number;
  chem: number;
  /** The mode's own adjustments, after out of position and chemistry (a Franchise coach's lift). */
  extra?: Adjustment[];
  note?: { text: string; tone: "star" | "costar" | "plain" | "dim" };
}

/** A Full GM role chip: ⭐ ×2 for the Star, 🌟 ×1.5 for Co-Stars, the spot's weight for the rest. */
function gmNote(entries: (RosterEntry | null)[], i: number): NonNullable<LineupSeat["note"]> {
  const { multiplier, role } = gmImpact(i, designateStars(entries));
  return {
    text: `${role === "star" ? "⭐ " : role === "costar" ? "🌟 " : ""}×${+multiplier.toFixed(2)}`,
    tone: role === "star" ? "star" : role === "costar" ? "costar" : multiplier >= 0.6 ? "plain" : "dim",
  };
}

const slotPlayer = (s: SavedRosterSlot) =>
  playerFor(s.player_id, s.name, s.rating, s.team, s.number, s.position_assigned, s.season, s.positions, s.double_zero);

/** A saved game's lineup, starters first, as the court and bench show it. */
export function lineupSeats(game: GameRecord): LineupSeat[] {
  const slots = game.user_roster ?? [];
  const entries: RosterEntry[] = slots.map((s) => ({
    player: slotPlayer(s),
    paid: s.bid_amount ?? 0,
    userBid: s.bid_amount ?? 0,
    cpuBid: 0,
  }));
  const mode = modeIdOf(game);
  const fullGm = mode === "full-gm";
  // Blacktop's three spots are a guard, a wing and a big, whatever the row saved them as.
  const blacktop = mode === "blacktop";
  const chem = chemistryBonuses(entries, game.category);
  return slots.map((s, i) => ({
    player: entries[i].player,
    label: fullGm
      ? GM_POSITIONS[i]
      : blacktop
        ? (BLACKTOP_POSITIONS[i] ?? s.position_assigned)
        : s.position_assigned.replace(/^Start /, ""),
    paid: s.bid_amount ?? 0,
    penalty: Math.max(0, s.rating - s.effective_rating),
    chem: chem[i] || 0,
    ...(fullGm ? { note: gmNote(entries, i) } : {}),
  }));
}

/** Where a starter stands on the half court (percent of its width and length; the rim is at the top). */
export type CourtSpot = { x: number; y: number };
const SPOTS: Record<string, CourtSpot> = {
  top: { x: 50, y: 79 },
  right: { x: 88, y: 55 },
  left: { x: 12, y: 55 },
  rimLeft: { x: 31, y: 25 },
  rimRight: { x: 69, y: 25 },
};
const SPOT_OF: Record<string, keyof typeof SPOTS> = {
  PG: "top",
  G: "top",
  Guard: "top",
  SG: "right",
  Wing: "left",
  W: "left",
  SF: "left",
  F: "left",
  PF: "rimLeft",
  C: "rimRight",
  Big: "rimRight",
  B: "rimRight",
};
const ORDER: (keyof typeof SPOTS)[] = ["top", "right", "left", "rimLeft", "rimRight"];

/**
 * Each starter's spot: the point guard at the top of the arc, the wings on the
 * wings, the power forward left of the rim and the center right of it. A label
 * that's taken or unknown gets the next free spot.
 */
export function courtSpots(labels: readonly string[]): CourtSpot[] {
  const used = new Set<string>();
  const wanted = labels.map((l) => SPOT_OF[l]);
  const spots = wanted.map((w) => (w && !used.has(w) ? (used.add(w), w) : undefined));
  return spots.map((s) => {
    if (s) return SPOTS[s];
    const free = ORDER.find((o) => !used.has(o))!;
    used.add(free);
    return SPOTS[free];
  });
}

/**
 * How far the starters' cards on a court have to shrink so no two overlap (1: they fit as they are). Two cards
 * clear each other when the distance between their spots is at least a card's width across, or a card's height
 * down, plus `gap`. `court` and `card` are in the same units (pixels on the page); a card or court with no size
 * yet (not laid out) needs no shrinking.
 */
export function seatScale(
  spots: readonly CourtSpot[],
  court: { width: number; height: number },
  card: { width: number; height: number },
  gap = 4,
): number {
  if (!(card.width > 0 && card.height > 0 && court.width > 0 && court.height > 0)) return 1;
  let scale = 1;
  for (let i = 0; i < spots.length; i++)
    for (let j = i + 1; j < spots.length; j++) {
      const across = (Math.abs(spots[i].x - spots[j].x) / 100) * court.width - gap;
      const down = (Math.abs(spots[i].y - spots[j].y) / 100) * court.height - gap;
      scale = Math.min(scale, Math.max(across / card.width, down / card.height));
    }
  return Math.max(0, scale);
}

/** A GM's Franchise of the Month team in one month, as franchise_teams holds it. */
export interface FranchiseMonthTeam {
  month: string;
  roster: { player_id: number; season?: number | null; paid?: number }[];
  coach: { id: string; paid?: number } | null;
}

/** Where that team finished, from franchise_results (finished months only). */
export interface FranchiseMonthResult {
  month: string;
  rank: number;
  score: number;
  /** How many teams were in the league. */
  teams: number;
}

/**
 * The Franchise team the profile shows: the best-scoring finished month, or,
 * for a GM who hasn't finished one, this month's team so far. Null with no team
 * that has a player.
 */
export function bestFranchiseMonth(
  teams: readonly FranchiseMonthTeam[],
  results: readonly FranchiseMonthResult[],
  currentMonth: string,
): { team: FranchiseMonthTeam; result: FranchiseMonthResult | null } | null {
  const withPlayers = teams.filter((t) => (t.roster ?? []).length > 0);
  let top: { team: FranchiseMonthTeam; result: FranchiseMonthResult } | null = null;
  for (const r of results) {
    const team = withPlayers.find((t) => t.month === r.month);
    if (team && (!top || r.score > top.result.score)) top = { team, result: r };
  }
  if (top) return top;
  const now = withPlayers.find((t) => t.month === currentMonth);
  return now ? { team: now, result: null } : null;
}

/**
 * A Franchise team's 13 as the court and bench show them, seated as Full GM
 * seats them. `playerOf` finds a roster line's player (franchisePlayer, which
 * needs the pool data).
 */
export function franchiseLineupSeats(
  team: FranchiseMonthTeam,
  playerOf: (id: number, season?: number | null) => Player | null,
): LineupSeat[] {
  const lines = team.roster ?? [];
  const paid = new Map(lines.map((l) => [l.player_id, l.paid ?? 0]));
  const players = lines.map((l) => playerOf(l.player_id, l.season)).filter((p): p is Player => p !== null);
  const seated = seatGm(players);
  // As the team's score counts them: the coach is one more teammate of his team's players, and lifts the
  // players his style reaches (by his rating plus his own chemistry with them).
  const coach = coachById(team.coach?.id);
  const chem = chemistryBonuses(seated, undefined, coach?.team);
  const lifted = new Set(coach ? liftedSeats(coach.style, seated) : []);
  const lift: Adjustment[] = coach ? [{ label: COACH, amount: coachView(coach, undefined, players).boost }] : [];
  return seated.flatMap((e, i) =>
    e
      ? [
          {
            player: e.player,
            label: GM_POSITIONS[i],
            paid: paid.get(e.player.id) ?? 0,
            penalty: gmPenalty(e.player.positions, i),
            chem: chem[i] || 0,
            extra: lifted.has(i) ? lift : undefined,
            note: gmNote(seated, i),
          },
        ]
      : [],
  );
}
