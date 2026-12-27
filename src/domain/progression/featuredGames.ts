/**
 * The home page's Featured Games: last week's (Monday to Sunday, Eastern) best online games, one for each way a game
 * can stand out, each a different game. Every real person in a featured game is paid COINS.FEATURED_GAME once the
 * week has closed (src/server/leaderboardPayouts payFeaturedGames).
 *
 *   closest:   the longest series (a Game 7 first), then the closest scores, then the strongest teams.
 *   upset:     the most rating the winner gained: the bigger the underdog, the more he gains.
 *   strongest: the two best teams that met, by both teams' power together.
 *
 * A game counts if at least one real person played it (a person against one of the bots counts).
 */
import { weekStartUtc } from "./missions";

/** The week the home page features at `now`: last week, Monday midnight to Monday midnight Eastern. `ref` (its
 *  Monday, "2026-12-21") keys its payouts. */
export function featuredWeek(now: Date): { from: Date; to: Date; ref: string } {
  const to = weekStartUtc(now);
  const from = weekStartUtc(new Date(to.getTime() - 12 * 3600_000));
  const ref = new Date(from.getTime() + 12 * 3600_000).toISOString().slice(0, 10);
  return { from, to, ref };
}

/** One side's saved row of a head-to-head game (the games table: each player saves his own). */
export interface H2hRow {
  /** The saved game's id: its page is /game/<id>. */
  id: string;
  userId: string;
  /** The other side's name. */
  opponentName: string;
  /** The same instant on both sides' rows: it pairs them. */
  playedAt: string;
  userWon: boolean;
  /** "4-3", winner's wins first. */
  seriesResult: string;
  /** Each game's score, this side's first. */
  scores: { user: number; opp: number }[];
  /** Both teams' power, this side's first. */
  userPower: number;
  oppPower: number;
  /** What this game did to this side's rating; null in a game that isn't rated. */
  ratingChange: number | null;
  /** The match's mode ("standard", "blacktop"…) and player pool. */
  mode: string;
  category: string;
}

export type FeaturedKind = "closest" | "upset" | "strongest";
export const FEATURED_KINDS: readonly FeaturedKind[] = ["closest", "upset", "strongest"];

export interface FeaturedSide {
  /** Null when this side saved no row (only the other side's row names him). */
  userId: string | null;
  name: string;
  power: number;
}

/** One game, as the home page shows it. */
export interface FeaturedGame {
  kind: FeaturedKind;
  /** The saved game to link to: the winner's row if he's a real person, else the loser's. */
  gameId: string;
  winner: FeaturedSide;
  loser: FeaturedSide;
  seriesResult: string;
  games: number;
  /** The points between the two sides over the whole series. */
  margin: number;
  /** The rating the winner gained (0 in an unrated game). */
  gain: number;
  mode: string;
  category: string;
  playedAt: string;
  /** The real people who played it: the ones it pays. */
  people: string[];
}

/** "4-3" → 7 games. */
const gamesIn = (result: string) =>
  result
    .split("-")
    .map(Number)
    .reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0);

/**
 * Pairs the rows of each head-to-head game (both sides save one, at the same instant) into one game. `nameOf` gives
 * a player's name; `isBot` tells the bots, who aren't real people. A game no real person played is left out.
 */
export function h2hGames(
  rows: readonly H2hRow[],
  nameOf: (userId: string) => string | undefined,
  isBot: (userId: string) => boolean,
): Omit<FeaturedGame, "kind">[] {
  const byGame = new Map<string, H2hRow[]>();
  for (const r of rows) {
    const list = byGame.get(r.playedAt) ?? [];
    list.push(r);
    byGame.set(r.playedAt, list);
  }
  const out: Omit<FeaturedGame, "kind">[] = [];
  for (const sides of Array.from(byGame.values())) {
    // Two games saved at the same instant by different pairs can't be told apart: skip them.
    if (sides.length > 2) continue;
    const winRow = sides.find((s) => s.userWon);
    const loseRow = sides.find((s) => !s.userWon);
    const row = winRow ?? loseRow!;
    if (sides.length === 2 && (!winRow || !loseRow)) continue;
    const people = sides.map((s) => s.userId).filter((id) => !isBot(id));
    if (people.length === 0) continue;
    const side = (own: H2hRow | undefined, other: H2hRow | undefined): FeaturedSide =>
      own
        ? { userId: own.userId, name: nameOf(own.userId) ?? other?.opponentName ?? "GM", power: own.userPower }
        : { userId: null, name: other!.opponentName, power: other!.oppPower };
    const winner = side(winRow, loseRow);
    const loser = side(loseRow, winRow);
    const gain = winRow ? Math.max(0, winRow.ratingChange ?? 0) : Math.max(0, -(row.ratingChange ?? 0));
    const linked = winRow && !isBot(winRow.userId) ? winRow : (loseRow ?? winRow)!;
    out.push({
      gameId: linked.id,
      winner,
      loser,
      seriesResult: row.seriesResult,
      games: gamesIn(row.seriesResult),
      margin: row.scores.reduce((sum, g) => sum + Math.abs(g.user - g.opp), 0),
      gain,
      mode: row.mode,
      category: row.category,
      playedAt: row.playedAt,
      people,
    });
  }
  return out;
}

type Game = Omit<FeaturedGame, "kind">;
const power = (g: Game) => g.winner.power + g.loser.power;

/** Each kind's order, best first; the latest game breaks a tie. */
const ORDER: Record<FeaturedKind, (a: Game, b: Game) => number> = {
  closest: (a, b) => b.games - a.games || a.margin - b.margin || power(b) - power(a),
  upset: (a, b) => b.gain - a.gain || a.margin - b.margin,
  strongest: (a, b) => power(b) - power(a) || b.games - a.games,
};

/** The week's featured games, one per kind, each a different game. A kind with no game left (or, for an upset, no
 *  rated win) is missing. */
export function pickFeaturedGames(games: readonly Game[]): FeaturedGame[] {
  const used = new Set<string>();
  const picks: FeaturedGame[] = [];
  for (const kind of FEATURED_KINDS) {
    const left = games.filter((g) => !used.has(g.gameId) && (kind !== "upset" || g.gain > 0));
    const best = [...left].sort((a, b) => ORDER[kind](a, b) || b.playedAt.localeCompare(a.playedAt))[0];
    if (!best) continue;
    used.add(best.gameId);
    picks.push({ kind, ...best });
  }
  return picks;
}
