/**
 * "Beat my lineup" challenges: a finished draft's pool and result that anyone with the link can try to beat, drafting
 * from the same players. Many friends can take one challenge; each take is an attempt, and the challenge page ranks
 * the maker and every attempt on one board.
 *
 * The browser sends only ids and amounts (which players, in which spots, for how much) and the series score. The
 * roster is rebuilt here from the real players, so a rating, a position or a name can't be made up; the series score
 * is the browser's own, like every CPU game's (docs/standards/architecture-standards.md, known gap 5.1).
 */
import { isValidPoolId, playersByIds } from "@/domain/players/pools";
import { teamStrength, WINS_TO_TAKE_SERIES } from "@/domain/simulation/simulation";
import { ROSTER_SIZE, type Player, type Roster } from "@/domain/types";
import type { SeriesResult } from "@/domain/simulation/simulation";

/** The most people one challenge ranks: past this, the link still plays but nothing more is saved. */
export const CHALLENGE_MAX_ATTEMPTS = 100;
/** The most players a challenge's pool can hold (a standard draft deals 10). */
export const CHALLENGE_MAX_POOL = 40;
/** The most a player in a challenge can have cost (the biggest budget of any mode a challenge comes from). */
export const CHALLENGE_MAX_PAID = 100;
/** What a guest is called on a challenge's board when they give no name. */
export const CHALLENGE_GUEST_NAME = "Guest GM";
/** A name on a challenge's board: as long as a GM name can be. */
export const CHALLENGE_NAME_MIN = 2;
export const CHALLENGE_NAME_MAX = 24;

/** How a series ended, as a challenge keeps it. */
export interface ChallengeSeries {
  winner: "user" | "cpu";
  userWins: number;
  cpuWins: number;
}

/** What a browser sends for a draft (a new challenge, or an attempt at one): ids, amounts and the score. */
export interface ChallengeDraftInput {
  category: string;
  /** The players dealt, by id. */
  pool: number[];
  /** Each spot's player id and what was paid for him, PG to C; null for a spot left empty. */
  roster: ({ playerId: number; paid: number } | null)[];
  series: ChallengeSeries;
}

/** A finished draft as the browser sends it: the players dealt and the roster by id, the series as its score. */
export function challengeDraftFrom(
  category: string,
  pool: readonly Pick<Player, "id">[],
  roster: Roster,
  series: Pick<SeriesResult, "winner" | "userWins" | "cpuWins">,
): ChallengeDraftInput {
  return {
    category,
    pool: pool.map((p) => p.id),
    roster: roster.map((e) => (e ? { playerId: e.player.id, paid: e.paid } : null)),
    series: { winner: series.winner, userWins: series.userWins, cpuWins: series.cpuWins },
  };
}

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

const isInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;

/** A series score that can really happen: someone reached the wins to take it, and the winner is who did. */
export function parseSeries(raw: unknown): Parsed<ChallengeSeries> {
  const s = raw as Partial<ChallengeSeries> | null;
  if (!s || typeof s !== "object") return { ok: false, error: "The series result is missing." };
  const { winner, userWins, cpuWins } = s;
  if (!isInt(userWins, 0, WINS_TO_TAKE_SERIES) || !isInt(cpuWins, 0, WINS_TO_TAKE_SERIES))
    return { ok: false, error: "The series score isn't a real score." };
  const userTook = userWins === WINS_TO_TAKE_SERIES && cpuWins < WINS_TO_TAKE_SERIES;
  const cpuTook = cpuWins === WINS_TO_TAKE_SERIES && userWins < WINS_TO_TAKE_SERIES;
  if (!(userTook && winner === "user") && !(cpuTook && winner === "cpu"))
    return { ok: false, error: "The series score doesn't match its winner." };
  return { ok: true, value: { winner, userWins, cpuWins } };
}

/**
 * A draft as a browser sent it, checked: a real pool, a list of distinct players, a roster of exactly ROSTER_SIZE
 * spots whose players are all from that list (each once) at a price from 0 to CHALLENGE_MAX_PAID, and a real score.
 * `pool` is only read for a new challenge; an attempt's players are checked against its challenge's pool instead.
 */
export function parseChallengeDraft(raw: unknown): Parsed<ChallengeDraftInput> {
  const d = raw as Partial<ChallengeDraftInput> | null;
  if (!d || typeof d !== "object") return { ok: false, error: "The draft is missing." };
  if (typeof d.category !== "string" || !isValidPoolId(d.category))
    return { ok: false, error: "That isn't a player pool." };
  if (
    !Array.isArray(d.pool) ||
    d.pool.length < ROSTER_SIZE ||
    d.pool.length > CHALLENGE_MAX_POOL ||
    !d.pool.every((id) => isInt(id, 1, Number.MAX_SAFE_INTEGER)) ||
    new Set(d.pool).size !== d.pool.length
  )
    return { ok: false, error: "The players dealt aren't a real list." };
  if (!Array.isArray(d.roster) || d.roster.length !== ROSTER_SIZE)
    return { ok: false, error: `A roster has ${ROSTER_SIZE} spots.` };
  const picked: number[] = [];
  for (const spot of d.roster) {
    if (spot === null) continue;
    if (!spot || !isInt(spot.playerId, 1, Number.MAX_SAFE_INTEGER) || !isInt(spot.paid, 0, CHALLENGE_MAX_PAID))
      return { ok: false, error: "A roster spot isn't a player and a price." };
    picked.push(spot.playerId);
  }
  if (picked.length === 0) return { ok: false, error: "The roster is empty." };
  if (new Set(picked).size !== picked.length) return { ok: false, error: "A player is on the roster twice." };
  const inPool = new Set(d.pool);
  if (!picked.every((id) => inPool.has(id))) return { ok: false, error: "A player on the roster wasn't dealt." };
  const series = parseSeries(d.series);
  if (!series.ok) return series;
  return {
    ok: true,
    value: {
      category: d.category,
      pool: [...d.pool],
      roster: d.roster.map((s) => (s ? { playerId: s.playerId, paid: s.paid } : null)),
      series: series.value,
    },
  };
}

/**
 * The roster a challenge keeps: each spot's real player (from the pool data, so his rating and positions are the
 * game's), what was paid for him, and the team's strength from them. Null when a player isn't in the pool's data.
 */
export function challengeRoster(
  category: string,
  roster: ChallengeDraftInput["roster"],
): { roster: Roster; teamRating: number } | null {
  const ids = roster.flatMap((s) => (s ? [s.playerId] : []));
  const players = new Map(playersByIds(category, ids).map((p) => [p.id, p]));
  if (players.size !== ids.length) return null;
  const built: Roster = roster.map((s) =>
    s ? { player: players.get(s.playerId)!, paid: s.paid, userBid: s.paid, cpuBid: 0 } : null,
  );
  return { roster: built, teamRating: teamStrength(built) };
}

/** A name for a challenge's board: trimmed, one space between words, or the guest name when too short or long. */
export function challengeName(raw: unknown): string {
  const name = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
  return name.length >= CHALLENGE_NAME_MIN && name.length <= CHALLENGE_NAME_MAX ? name : CHALLENGE_GUEST_NAME;
}

/** One place on a challenge's board: the maker or an attempt. */
export interface ChallengeEntry {
  /** The attempt's id, or "maker". */
  id: string;
  /** Their account (for a profile link); null for a guest. */
  userId: string | null;
  name: string;
  avatar: string | null;
  series: ChallengeSeries;
  teamRating: number;
  /** When it was played (ISO): the earlier of two equal results ranks higher. */
  at: string;
}

/**
 * A challenge's board: a series win above a loss, then the stronger team, then whoever played first (the maker
 * played before anyone took the challenge). Returns a new, sorted list.
 */
export function rankChallenge(entries: readonly ChallengeEntry[]): ChallengeEntry[] {
  return [...entries].sort(
    (a, b) =>
      Number(b.series.winner === "user") - Number(a.series.winner === "user") ||
      b.teamRating - a.teamRating ||
      a.at.localeCompare(b.at),
  );
}
