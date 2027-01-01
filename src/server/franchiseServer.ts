/**
 * The Franchise on the server: the board, claims, money, the
 * league, the bots' front offices, and finishing a month with its playoffs.
 * The rules are in src/domain/modes/franchise.ts.
 *
 * Nothing needs a scheduled job: whoever looks at the board first tidies it
 * (drops lots whose time is up, fills empty spots) and, early in a new
 * month, finishes the last one.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { HttpError } from "./apiServer";
import { notify, notifyMany } from "./notify";
import { COINS } from "@/domain/progression/coins";
import { BOTS, botRoll, isBot } from "@/domain/pvp/bots";
import { botLotScore, botSpendPlan } from "@/domain/modes/franchiseBotSpend";
import {
  BOARD_PLAYERS,
  FRANCHISE_HISTORY_MONTHS,
  BRACKET_ORDER,
  dayOfMonth,
  fairPrice,
  franchiseMoney,
  franchiseMonth,
  franchisePlayer,
  franchiseScore,
  isRealPlayer,
  lotExpired,
  monthEnd,
  lotPrice,
  openingPrice,
  pickLotPlayer,
  tierOf,
  planClaim,
  planCoach,
  rosterScore,
  versionKey,
  previousMonth,
  FRANCHISE_PLAYOFF_TEAMS,
  franchisePrize,
  franchiseFinishNote,
  isCentury,
  type BracketSeries,
  type FinalStanding,
  type MonthResult,
  type LotTier,
} from "@/domain/modes/franchise";
import { GM_ROSTER_SIZE, seatGm, simulateGmSeries } from "@/domain/modes/fullGm";
import {
  coachById,
  coachOpeningPrice,
  coachSeats,
  coachView,
  pickLotCoach,
  type Coach,
} from "@/domain/modes/franchiseCoach";
import { withSeed } from "@/domain/rng";
import { eraLabel, type Player } from "@/domain/types";

interface LotRow {
  id: string;
  month: string;
  slot: number;
  tier: LotTier | "coach";
  /** Null on a coach's lot. */
  player_id: number | null;
  /** A head coach's id (src/content/coaches.ts) instead of a player. */
  coach?: string | null;
  /** The version's season; null on lots from before seasons (and before db/changes/2026-12-02-2). */
  season?: number | null;
  start_price: number;
  listed_at: string;
  claimed_by: string | null;
  dropped_at: string | null;
}

interface RosterLine {
  player_id: number;
  season?: number;
  paid: number;
  at: string;
}

interface TeamRow {
  month: string;
  user_id: string;
  joined_day: number;
  roster: RosterLine[];
  /** The head coach and what he cost. */
  coach?: CoachLine | null;
  spent: number;
  version: number;
}

interface CoachLine {
  id: string;
  paid: number;
  at: string;
}

/** A team's coach (null for none, or one who's no longer in the game). */
const teamCoach = (team: Pick<TeamRow, "coach">): Coach | null => coachById(team.coach?.id);

/** A player as the page needs him. */
const publicPlayer = (p: Player) => ({
  id: p.id,
  ...(p.season ? { season: p.season } : {}),
  name: p.name,
  rating: p.rating,
  positions: p.positions,
  teams: p.teams.slice(0, 1),
  number: p.number,
  era: eraLabel(p),
});
export type PublicPlayer = ReturnType<typeof publicPlayer>;

const rosterPlayers = (team: Pick<TeamRow, "roster">): Player[] =>
  (team.roster ?? []).map((l) => franchisePlayer(l.player_id, l.season)).filter((p): p is Player => !!p);

// ── The board ──────────────────────────────────────────────────────

async function openLots(db: SupabaseClient, month: string): Promise<LotRow[]> {
  const { data, error } = await db
    .from("franchise_lots")
    .select("*")
    .eq("month", month)
    .is("claimed_by", null)
    .is("dropped_at", null);
  if (error) throw new HttpError(503, "The Monthly Franchise isn't set up yet (db/schema/08-franchise.sql).");
  return (data ?? []) as LotRow[];
}

/**
 * Every version, and every coach ("coach:<id>"), listed this month (claimed,
 * dropped or open): no player comes back. `hired`: the coaches claimed this
 * month (a coach left unhired can be listed again once every coach has been).
 */
async function listedThisMonth(
  db: SupabaseClient,
  month: string,
): Promise<{ listed: Set<string>; hired: Set<string> }> {
  const { data } = await db.from("franchise_lots").select("*").eq("month", month).limit(20000);
  const lots = (data ?? []) as LotRow[];
  return {
    listed: new Set(
      lots.map((l) => (l.coach ? `coach:${l.coach}` : versionKey({ id: l.player_id ?? 0, season: l.season }))),
    ),
    hired: new Set(lots.filter((l) => l.coach && l.claimed_by).map((l) => l.coach as string)),
  };
}

/**
 * Puts a coach in the coach's spot: true if it listed one (or another server just did).
 * Before db/changes/2026-12-11-1-franchise-coach.sql there's no coach column; then it lists a player.
 */
async function fillSlotWithCoach(
  db: SupabaseClient,
  month: string,
  slot: number,
  listed: Set<string>,
  hired: Set<string>,
) {
  const coaches = new Set(
    Array.from(listed)
      .filter((k) => k.startsWith("coach:"))
      .map((k) => k.slice(6)),
  );
  const coach = pickLotCoach(coaches, Math.random, hired);
  if (!coach) return false;
  listed.add(`coach:${coach.id}`);
  const { error } = await db.from("franchise_lots").insert({
    month,
    slot,
    tier: "coach",
    player_id: null,
    coach: coach.id,
    start_price: coachOpeningPrice(coach, fairPrice, Math.random),
  });
  if (error && error.code !== "23505") {
    console.warn("[franchise] couldn't list a coach:", error.message);
    return false;
  }
  return true;
}

/**
 * Puts a new player in an empty spot (another server may beat us to it;
 * that's fine). `onBoard`: the ids of the players on the board now, so no
 * player has two versions up at once.
 */
async function fillSlot(
  db: SupabaseClient,
  month: string,
  slot: number,
  listed: Set<string>,
  onBoard: Set<number>,
): Promise<void> {
  const player = pickLotPlayer(listed, onBoard);
  if (!player) return;
  listed.add(versionKey(player));
  onBoard.add(player.id);
  // The tier is kept for older pages; the board no longer has spots by tier.
  const lot = { month, slot, tier: tierOf(player.rating), player_id: player.id, start_price: openingPrice(player) };
  const { error } = await db.from("franchise_lots").insert({ ...lot, season: player.season ?? null });
  if (error && /season/.test(error.message)) {
    // The season column comes with db/changes/2026-12-02-2-franchise-versions.sql; until it's run, list him without it.
    console.warn("[franchise] lots have no season column yet:", error.message);
    const retry = await db.from("franchise_lots").insert(lot);
    if (retry.error && retry.error.code !== "23505")
      console.error("[franchise] couldn't fill a spot:", retry.error.message);
  } else if (error && error.code !== "23505") {
    // 23505: another server filled this spot first. Anything else leaves it empty until the next visit.
    console.error("[franchise] couldn't fill a spot:", error.message);
  }
}

/** Drops lots whose time on the board is up and fills the board: a head coach and BOARD_PLAYERS players. Returns the board. */
export async function tidyBoard(db: SupabaseClient, month: string, now = Date.now()): Promise<LotRow[]> {
  let lots = await openLots(db, month);
  // Time up (lotSchedule), not a real NBA player (from before the board left those out), or a
  // player no pool has any more: the page can't show him, so his spot would stay empty.
  const expired = lots.filter(
    (l) =>
      lotExpired(l.id, l.listed_at, now) ||
      (l.coach
        ? !coachById(l.coach)
        : l.player_id === null || !isRealPlayer({ id: l.player_id }) || !franchisePlayer(l.player_id, l.season)),
  );
  for (const l of expired) {
    await db
      .from("franchise_lots")
      .update({ dropped_at: new Date(now).toISOString() })
      .eq("id", l.id)
      .is("claimed_by", null)
      .is("dropped_at", null);
  }
  lots = lots.filter((l) => !expired.includes(l));
  // One head coach always up (while any is left to list) and BOARD_PLAYERS players. A board from
  // before the coach's spot (all players) takes its coach in a spot past them, and the next player
  // to leave isn't replaced.
  const coachUp = lots.some((l) => l.coach);
  let playersNeeded = BOARD_PLAYERS - lots.filter((l) => !l.coach).length;
  if (!coachUp || playersNeeded > 0) {
    const taken = new Set(lots.map((l) => l.slot));
    const nextSlot = () => {
      let slot = 0;
      while (taken.has(slot)) slot++;
      taken.add(slot);
      return slot;
    };
    const { listed, hired } = await listedThisMonth(db, month);
    const onBoard = new Set(lots.map((l) => l.player_id).filter((id): id is number => id !== null));
    // No coach left to list: his spot gets a player.
    if (!coachUp) {
      const slot = nextSlot();
      if (!(await fillSlotWithCoach(db, month, slot, listed, hired))) {
        taken.delete(slot);
        playersNeeded++;
      }
    }
    for (; playersNeeded > 0; playersNeeded--) await fillSlot(db, month, nextSlot(), listed, onBoard);
    lots = await openLots(db, month);
  }
  return lots.sort((a, b) => a.slot - b.slot);
}

// ── Teams and money ────────────────────────────────────────────────

async function teamOf(db: SupabaseClient, month: string, userId: string): Promise<TeamRow | null> {
  const { data } = await db
    .from("franchise_teams")
    .select("month, user_id, joined_day, roster, coach, spent, version")
    .eq("month", month)
    .eq("user_id", userId)
    .maybeSingle();
  return (data as TeamRow | null) ?? null;
}

async function daysShown(db: SupabaseClient, month: string, userId: string): Promise<number> {
  const { count } = await db
    .from("franchise_checkins")
    .select("day", { count: "exact", head: true })
    .eq("month", month)
    .eq("user_id", userId);
  return count ?? 0;
}

/** Opening the board: today counts as a day shown, and a first visit this month joins the league. */
export async function showUp(db: SupabaseClient, userId: string, now = new Date()): Promise<TeamRow> {
  const month = franchiseMonth(now);
  const day = dayOfMonth(now);
  await db
    .from("franchise_checkins")
    .upsert({ month, user_id: userId, day }, { onConflict: "month,user_id,day", ignoreDuplicates: true });
  let team = await teamOf(db, month, userId);
  if (!team) {
    await db
      .from("franchise_teams")
      .upsert({ month, user_id: userId, joined_day: day }, { onConflict: "month,user_id", ignoreDuplicates: true });
    team = await teamOf(db, month, userId);
  }
  if (!team) throw new HttpError(503, "The Monthly Franchise isn't set up yet (db/schema/08-franchise.sql).");
  return team;
}

export async function myFranchise(db: SupabaseClient, team: TeamRow) {
  const shown = await daysShown(db, team.month, team.user_id);
  const players = rosterPlayers(team);
  const coach = teamCoach(team);
  return {
    joinedDay: team.joined_day,
    daysShown: shown,
    spent: team.spent,
    money: franchiseMoney(team.joined_day, shown, team.spent),
    score: franchiseScore(players, franchiseMoney(team.joined_day, shown, team.spent), team.month, coach),
    coach: coach ? coachView(coach, team.coach?.paid, players) : null,
    roster: team.roster
      .map((l) => {
        const p = franchisePlayer(l.player_id, l.season);
        return p ? { ...publicPlayer(p), paid: l.paid } : null;
      })
      .filter(Boolean),
  };
}

// ── Claiming ───────────────────────────────────────────────────────

export async function claimLot(db: SupabaseClient, userId: string, lotId: string, now = new Date()) {
  const month = franchiseMonth(now);
  const team = await showUp(db, userId, now);
  const { data: lot } = await db.from("franchise_lots").select("*").eq("id", lotId).maybeSingle();
  const l = lot as LotRow | null;
  if (!l || l.month !== month) throw new HttpError(404, "That player isn't on the board.");
  if (l.claimed_by || l.dropped_at || lotExpired(l.id, l.listed_at, now.getTime())) {
    throw new HttpError(409, "Someone just claimed him. The board has a new player.");
  }
  if (l.coach) return hireCoach(db, userId, team, l, now);
  const player = l.player_id === null ? null : franchisePlayer(l.player_id, l.season);
  if (!player) throw new HttpError(404, "That player isn't on the board.");

  const price = lotPrice(l.id, l.start_price, l.listed_at, now.getTime());
  const shown = await daysShown(db, month, userId);
  const money = franchiseMoney(team.joined_day, shown, team.spent);
  if (money < price) throw new HttpError(400, `He costs $${price} and you have $${money}.`);
  if (rosterPlayers(team).some((p) => p.id === player.id)) throw new HttpError(400, "He's already on your team.");
  const plan = planClaim(rosterPlayers(team), player, month, teamCoach(team));
  // He wouldn't make the team better: buying him just takes him off the board and opens the spot.
  if (!plan) return { ...(await cycleLot(db, userId, team, l, price, now)), player: publicPlayer(player), coach: null };

  // First come, first served: only one claim can take the lot.
  const { data: took } = await db
    .from("franchise_lots")
    .update({ claimed_by: userId, claimed_at: now.toISOString(), price_paid: price })
    .eq("id", l.id)
    .is("claimed_by", null)
    .is("dropped_at", null)
    .select("id");
  if (!took || took.length !== 1) throw new HttpError(409, "Someone just claimed him. The board has a new player.");

  // Players already on the team keep what they cost. A line signed before seasons were
  // stored has no season, but rosterPlayers gave him one, so match it by player id too.
  const kept = new Map(team.roster.map((line) => [versionKey({ id: line.player_id, season: line.season }), line]));
  const keptNoSeason = new Map(team.roster.filter((line) => !line.season).map((line) => [line.player_id, line]));
  const roster: RosterLine[] = plan.roster.map((p) => {
    const line = kept.get(versionKey(p)) ?? keptNoSeason.get(p.id);
    if (line) return line;
    return { player_id: p.id, ...(p.season ? { season: p.season } : {}), paid: price, at: now.toISOString() };
  });
  const { data: saved } = await db
    .from("franchise_teams")
    .update({ roster, spent: team.spent + price, version: team.version + 1 })
    .eq("month", month)
    .eq("user_id", userId)
    .eq("version", team.version)
    .select("version");
  if (!saved || saved.length !== 1) {
    // Another claim of yours landed first: put the lot back (or, if its spot is already refilled, let it go).
    const { error } = await db
      .from("franchise_lots")
      .update({ claimed_by: null, claimed_at: null, price_paid: null })
      .eq("id", l.id);
    if (error) await db.from("franchise_lots").update({ dropped_at: now.toISOString() }).eq("id", l.id);
    throw new HttpError(409, "Your roster just changed. Try again.");
  }

  await tidyBoard(db, month, now.getTime());
  return {
    player: publicPlayer(player),
    coach: null,
    price,
    cut: plan.cut ? publicPlayer(plan.cut) : null,
    before: plan.before,
    after: plan.after,
  };
}

/**
 * Buying a lot that wouldn't make the team better: the GM pays for it and it leaves the board (nobody else can
 * have him, and the spot is refilled), but the team is the same. The same first-come and roster-version checks as
 * signing a player. Shared by players and coaches; the caller adds who it was.
 */
async function cycleLot(db: SupabaseClient, userId: string, team: TeamRow, l: LotRow, price: number, now: Date) {
  const month = team.month;
  const { data: took } = await db
    .from("franchise_lots")
    .update({ claimed_by: userId, claimed_at: now.toISOString(), price_paid: price })
    .eq("id", l.id)
    .is("claimed_by", null)
    .is("dropped_at", null)
    .select("id");
  if (!took || took.length !== 1) throw new HttpError(409, "Someone just claimed him. The board has a new player.");
  const { data: saved } = await db
    .from("franchise_teams")
    .update({ spent: team.spent + price, version: team.version + 1 })
    .eq("month", month)
    .eq("user_id", userId)
    .eq("version", team.version)
    .select("version");
  if (!saved || saved.length !== 1) {
    const { error } = await db
      .from("franchise_lots")
      .update({ claimed_by: null, claimed_at: null, price_paid: null })
      .eq("id", l.id);
    if (error) await db.from("franchise_lots").update({ dropped_at: now.toISOString() }).eq("id", l.id);
    throw new HttpError(409, "Your team just changed. Try again.");
  }
  await tidyBoard(db, month, now.getTime());
  const score = rosterScore(rosterPlayers(team), month, teamCoach(team));
  return { price, cut: null, cycled: true as const, before: score, after: score };
}

/**
 * Hiring the coach on a lot: he replaces the team's coach (what the old one cost stays spent). When he wouldn't
 * make the team better, hiring him only takes him off the board (cycleLot). The same first-come and roster-version
 * checks as signing a player.
 */
async function hireCoach(db: SupabaseClient, userId: string, team: TeamRow, l: LotRow, now: Date) {
  const month = team.month;
  const coach = coachById(l.coach);
  if (!coach) throw new HttpError(404, "That coach isn't on the board.");
  const price = lotPrice(l.id, l.start_price, l.listed_at, now.getTime());
  const shown = await daysShown(db, month, userId);
  const money = franchiseMoney(team.joined_day, shown, team.spent);
  if (money < price) throw new HttpError(400, `He costs $${price} and you have $${money}.`);
  const current = teamCoach(team);
  if (current?.id === coach.id) throw new HttpError(400, "He's already your coach.");
  const plan = planCoach(rosterPlayers(team), current, coach, month);
  if (!plan) {
    // He wouldn't make the team better: hiring him just takes him off the board and opens the spot.
    const cycled = await cycleLot(db, userId, team, l, price, now);
    return { ...cycled, player: null, coach: coachView(coach, price, rosterPlayers(team)), replaced: null };
  }

  const { data: took } = await db
    .from("franchise_lots")
    .update({ claimed_by: userId, claimed_at: now.toISOString(), price_paid: price })
    .eq("id", l.id)
    .is("claimed_by", null)
    .is("dropped_at", null)
    .select("id");
  if (!took || took.length !== 1) throw new HttpError(409, "Someone just hired him. The board has someone new.");

  const line: CoachLine = { id: coach.id, paid: price, at: now.toISOString() };
  const { data: saved } = await db
    .from("franchise_teams")
    .update({ coach: line, spent: team.spent + price, version: team.version + 1 })
    .eq("month", month)
    .eq("user_id", userId)
    .eq("version", team.version)
    .select("version");
  if (!saved || saved.length !== 1) {
    const { error } = await db
      .from("franchise_lots")
      .update({ claimed_by: null, claimed_at: null, price_paid: null })
      .eq("id", l.id);
    if (error) await db.from("franchise_lots").update({ dropped_at: now.toISOString() }).eq("id", l.id);
    throw new HttpError(409, "Your team just changed. Try again.");
  }

  await tidyBoard(db, month, now.getTime());
  return {
    player: null,
    coach: coachView(coach, price, rosterPlayers(team)),
    price,
    cut: null,
    replaced: current ? coachView(current, team.coach?.paid, rosterPlayers(team)) : null,
    before: plan.before,
    after: plan.after,
  };
}

// ── The league ─────────────────────────────────────────────────────

export async function league(db: SupabaseClient, month: string) {
  const { data } = await db
    .from("franchise_teams")
    .select("user_id, roster, coach, spent, joined_day")
    .eq("month", month)
    .limit(2000);
  const teams = (data ?? []) as Pick<TeamRow, "user_id" | "roster" | "coach" | "spent" | "joined_day">[];
  const ids = teams.map((t) => t.user_id);
  const century = await centuryTeams(db, month);
  // Days each GM has shown up, for the money they have left.
  const shown = new Map<string, number>();
  const { data: checkins } = await db.from("franchise_checkins").select("user_id").eq("month", month).limit(100000);
  for (const c of checkins ?? []) shown.set(c.user_id as string, (shown.get(c.user_id as string) ?? 0) + 1);
  const names = new Map<string, { name: string; avatar: string | null }>();
  for (let i = 0; i < ids.length; i += 200) {
    const { data: profiles } = await db
      .from("profiles")
      .select("id, display_name, avatar_url")
      .in("id", ids.slice(i, i + 200));
    for (const p of profiles ?? [])
      names.set(p.id as string, { name: (p.display_name as string) || "GM", avatar: (p.avatar_url as string) ?? null });
  }
  return teams
    .map((t) => {
      const players = rosterPlayers(t);
      const money = franchiseMoney(t.joined_day, shown.get(t.user_id) ?? 1, t.spent);
      const coach = teamCoach(t);
      return {
        userId: t.user_id,
        name: names.get(t.user_id)?.name ?? "GM",
        avatar: names.get(t.user_id)?.avatar ?? null,
        bot: isBot(t.user_id),
        /** In Triple Digits this month (reached 100 power). */
        century: century.has(t.user_id),
        score: franchiseScore(players, money, month, coach),
        spent: t.spent,
        money,
        coach: coach ? coachView(coach, t.coach?.paid, players) : null,
        roster: t.roster
          .map((l) => {
            const p = franchisePlayer(l.player_id, l.season);
            return p ? { ...publicPlayer(p), paid: l.paid } : null;
          })
          .filter(Boolean),
      };
    })
    .sort((a, b) => b.score - a.score || a.spent - b.spent);
}

export function boardView(lots: LotRow[]) {
  return lots
    .map((l) => {
      if (l.coach) {
        const c = coachById(l.coach);
        return c
          ? {
              id: l.id,
              slot: l.slot,
              tier: l.tier,
              coach: coachView(c),
              startPrice: l.start_price,
              listedAt: l.listed_at,
            }
          : null;
      }
      const p = l.player_id === null ? null : franchisePlayer(l.player_id, l.season);
      return p
        ? {
            id: l.id,
            slot: l.slot,
            tier: l.tier,
            player: publicPlayer(p),
            startPrice: l.start_price,
            listedAt: l.listed_at,
          }
        : null;
    })
    .filter(Boolean);
}

// ── Finishing a month ──────────────────────────────────────────────

/** Final standings and the top-8 playoffs for a finished month, once. */
export async function finishMonth(db: SupabaseClient, month: string): Promise<void> {
  const { data: done } = await db.from("franchise_results").select("month").eq("month", month).maybeSingle();
  if (done) return;
  const table = await league(db, month);
  if (table.length === 0) return;
  const seeds = table.slice(0, FRANCHISE_PLAYOFF_TEAMS);
  // Each team as it plays: seated, with its coach's lift.
  const rosterOf = (id: string) => {
    const team = table.find((t) => t.userId === id);
    return coachSeats(
      seatGm(
        (team?.roster ?? [])
          .map((p) => franchisePlayer((p as { id: number; season?: number }).id, (p as { season?: number }).season))
          .filter((p): p is Player => !!p),
      ),
      coachById(team?.coach?.id),
    );
  };
  const coachTeamOf = (id: string) => coachById(table.find((t) => t.userId === id)?.coach?.id)?.team;

  // The playoffs, on the month's seed. Synchronous: the writes below happen
  // after the seed is gone, so no other request draws from it.
  const { bracket, champion } = withSeed(`franchise:${month}`, () => {
    const bracket: BracketSeries[] = [];
    let alive: string[] =
      seeds.length === FRANCHISE_PLAYOFF_TEAMS
        ? BRACKET_ORDER.flatMap(([a, b]) => [seeds[a].userId, seeds[b].userId])
        : seeds.map((s) => s.userId);
    let round = 1;
    while (alive.length > 1) {
      const next: string[] = [];
      for (let i = 0; i < alive.length; i += 2) {
        const a = alive[i];
        const b = alive[i + 1];
        if (!b) {
          next.push(a);
          continue;
        }
        // Their facilities play too (money left at the end of the month), and their coaches' chemistry.
        const s = simulateGmSeries(
          rosterOf(a),
          rosterOf(b),
          `franchise-${month}-r${round}-${i}`,
          undefined,
          {
            user: table.find((t) => t.userId === a)?.money ?? 0,
            cpu: table.find((t) => t.userId === b)?.money ?? 0,
          },
          { user: coachTeamOf(a), cpu: coachTeamOf(b) },
        );
        const winner = s.winner === "user" ? a : b;
        bracket.push({
          round,
          a,
          b,
          winner,
          result: `${Math.max(s.userWins, s.cpuWins)}-${Math.min(s.userWins, s.cpuWins)}`,
          games: s.games.map((g) => ({ a: g.userScore, b: g.cpuScore })),
        });
        next.push(winner);
      }
      alive = next;
      round++;
    }
    return { bracket, champion: alive[0] ?? null };
  });

  {
    const { data: wrote } = await db
      .from("franchise_results")
      .upsert(
        {
          month,
          // Everything the results page shows, as it stood when the month ended.
          standings: table.map((t, i): FinalStanding => ({
            rank: i + 1,
            userId: t.userId,
            name: t.name,
            avatar: t.avatar,
            bot: t.bot,
            score: t.score,
            money: t.money,
            spent: t.spent,
            roster: t.roster as FinalStanding["roster"],
            coach: t.coach,
          })),
          bracket,
          champion,
        },
        { onConflict: "month", ignoreDuplicates: true },
      )
      .select("month");
    if (!wrote || wrote.length === 0) return; // someone else finished it

    // Prizes for everyone in the playoffs, AI GMs included.
    const prize = (id: string) => franchisePrize(id, bracket, champion);
    for (const s of seeds) {
      // The ledger row makes the prize happen once.
      const { error } = await db
        .from("coin_awards")
        .insert({ user_id: s.userId, source: "franchise", ref: month, amount: prize(s.userId), day: month });
      if (!error) await db.rpc("award_coins_server", { uid: s.userId, amount: prize(s.userId) });
    }
    // Every GM in the league hears how their month ended (the AI GMs don't read notifications).
    const champ = champion ? { id: champion, name: table.find((t) => t.userId === champion)?.name ?? "" } : null;
    table.forEach((t, i) => {
      if (t.bot) return;
      const note = franchiseFinishNote(month, t.userId, i + 1, table.length, bracket, champ);
      notify(t.userId, "franchise", note.title, note.body, "/franchise");
    });
  }
}

// ── The Triple Digits ───────────────────────────────────────────────

/**
 * A team at 100 power (isCentury) for the first time this month joins Triple Digits: it's marked
 * (franchise_teams.century_at, set once), paid COINS.FRANCHISE_CENTURY if it's the GM's first time ever (nothing in
 * later months), and everyone else in the league is told.
 * Returns the prize when it joined just now (the page celebrates), null otherwise. Never fails a claim or a view:
 * before db/changes/2026-12-17-1-franchise-century.sql has run, nobody joins.
 */
export async function markCentury(
  db: SupabaseClient,
  userId: string,
  power: number,
  now = new Date(),
): Promise<{ coins: number } | null> {
  if (!isCentury(power)) return null;
  const month = franchiseMonth(now);
  const { data: joined, error } = await db
    .from("franchise_teams")
    .update({ century_at: now.toISOString() })
    .eq("month", month)
    .eq("user_id", userId)
    .is("century_at", null)
    .select("user_id");
  if (error || !joined || joined.length !== 1) return null;

  // The prize, the first time ever only (a ledger row from any earlier month means it was paid).
  const { count: before, error: counted } = await db
    .from("coin_awards")
    .select("ref", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("source", "franchise_century");
  let coins = 0;
  if (!counted && !before) {
    const { error: ledger } = await db.from("coin_awards").insert({
      user_id: userId,
      source: "franchise_century",
      ref: month,
      amount: COINS.FRANCHISE_CENTURY,
      day: month,
    });
    if (!ledger) {
      await db.rpc("award_coins_server", { uid: userId, amount: COINS.FRANCHISE_CENTURY });
      coins = COINS.FRANCHISE_CENTURY;
    }
  }

  const shown = power.toFixed(1);
  if (coins > 0)
    notify(
      userId,
      "coins",
      `Triple Digits: +${coins.toLocaleString("en-US")} coins`,
      `Your team hit ${shown} power.`,
      "/franchise",
    );
  const [{ data: me }, { data: teams }] = await Promise.all([
    db.from("profiles").select("display_name").eq("id", userId).maybeSingle(),
    db.from("franchise_teams").select("user_id").eq("month", month).neq("user_id", userId).limit(2000),
  ]);
  const name = (me?.display_name as string | undefined) || "A GM";
  const others = (teams ?? []).map((t) => t.user_id as string).filter((id) => !isBot(id));
  notifyMany(
    others,
    "franchise",
    `${name} hit triple digits`,
    `${shown} power in the Monthly Franchise.`,
    "/franchise",
  );
  return { coins };
}

/** The teams in Triple Digits this month (empty before the change script has run). */
async function centuryTeams(db: SupabaseClient, month: string): Promise<Set<string>> {
  const { data, error } = await db
    .from("franchise_teams")
    .select("user_id")
    .eq("month", month)
    .not("century_at", "is", null)
    .limit(2000);
  return new Set(error ? [] : (data ?? []).map((t) => t.user_id as string));
}

/** Early in a month, the first visitor finishes last month. */
export async function finishLastMonthIfNeeded(db: SupabaseClient, now = new Date()): Promise<void> {
  await finishMonth(db, previousMonth(franchiseMonth(now))).catch((e) => console.warn("[franchise] finish:", e));
}

/** A finished month's standings, playoffs and champion (null if it hasn't finished). */
export async function monthResult(db: SupabaseClient, month: string): Promise<MonthResult | null> {
  const { data, error } = await db
    .from("franchise_results")
    .select("month, standings, bracket, champion")
    .eq("month", month)
    .maybeSingle();
  if (error) throw new Error(`franchise results: ${error.message}`);
  return (data as MonthResult | null) ?? null;
}

/** The last year of finished months, newest first, with each champion's name. */
export async function finishedMonths(db: SupabaseClient): Promise<{ month: string; champion: string | null }[]> {
  const { data, error } = await db
    .from("franchise_results")
    .select("month, standings, champion")
    .order("month", { ascending: false })
    .limit(FRANCHISE_HISTORY_MONTHS);
  if (error) throw new Error(`franchise months: ${error.message}`);
  return ((data ?? []) as Pick<MonthResult, "month" | "standings" | "champion">[]).map((r) => ({
    month: r.month,
    champion: r.standings.find((s) => s.userId === r.champion)?.name ?? null,
  }));
}

// ── Bots ───────────────────────────────────────────────────────────

let lastBotPass = 0;

/**
 * The bots' front offices (from src/server/botTick, once a pass, about hourly):
 * each shows up most days, and claims a player when his price has fallen
 * far enough below what he's worth to it and he makes its team better.
 * Sharper bots wait for better bargains.
 */
export async function franchiseBots(db: SupabaseClient, now = new Date()): Promise<string[]> {
  if (now.getTime() - lastBotPass < 20 * 60 * 1000) return [];
  lastBotPass = now.getTime();
  const month = franchiseMonth(now);
  const day = dayOfMonth(now);
  const hour = now.getUTCHours();
  const log: string[] = [];
  let lots = await tidyBoard(db, month, now.getTime());
  const daysLeft = Math.max(0.25, (monthEnd(month).getTime() - now.getTime()) / 86_400_000);
  for (const bot of BOTS) {
    const team = await showUp(db, bot.id, now);
    const open = GM_ROSTER_SIZE - team.roster.length;
    // A team with no coach yet counts him as one more spot to fill.
    const toFill = open + (team.coach ? 0 : 1);
    const plan = botSpendPlan({
      money: franchiseMoney(team.joined_day, await daysShown(db, month, bot.id), team.spent),
      daysLeft,
      openSpots: open,
      toFill,
    });
    // How far behind it is: the spots it still has to fill against the days
    // left, at about three signings a day. Near 0 it can wait for bargains;
    // at 1 (a month that started late, or the last days) it pays up.
    const urgency = Math.min(1, open / (daysLeft * 3));
    // Each bot has its own hour to check in and skips about one day in ten,
    // unless it's running out of time or sitting on money it would waste.
    const checkHour = Math.floor(botRoll(bot.id, "franchise-hour") * 24);
    const relaxed = urgency < 0.5 && plan.flush < 0.5;
    if (relaxed && (botRoll(bot.id, month, day, "skip") < 0.1 || hour < checkHour)) continue;
    const sharp = Math.max(0, ["pro", "starter", "all-star", "superstar", "hall-of-fame"].indexOf(bot.skill) / 4);
    // 0.8–1.2 of what he's worth, the sharper bots holding out for better
    // bargains; the further behind, and the more money it would otherwise
    // waste, the more it will pay (src/domain/modes/franchiseBotSpend).
    const appetite = 1.05 - 0.25 * sharp + 0.15 * botRoll(bot.id, month, day, "appetite") + urgency + plan.flush;
    const pass = Math.floor(now.getTime() / (20 * 60 * 1000));
    // At most one signing a pass: the chance of shopping at all sets the pace.
    if (botRoll(bot.id, "franchise-pass", pass) < plan.shopChance) {
      const { spendable, mostForOne, flush } = plan;
      let best: { lot: LotRow; score: number; price: number } | null = null;
      for (const lot of lots) {
        const price = lotPrice(lot.id, lot.start_price, lot.listed_at, now.getTime());
        // A coach: worth it at about what he'd open at, and only if he lifts the team.
        const coach = lot.coach ? coachById(lot.coach) : null;
        if (lot.coach && !coach) continue;
        const p = coach || lot.player_id === null ? null : franchisePlayer(lot.player_id, lot.season);
        if (!coach && !p) continue;
        const worth = coach ? fairPrice(coach.rating - 8) : fairPrice(p!.rating);
        if (price > spendable || price > mostForOne || price > worth * appetite) continue;
        const change = coach
          ? planCoach(rosterPlayers(team), teamCoach(team), coach, month)
          : planClaim(rosterPlayers(team), p!, month, teamCoach(team));
        if (!change) continue;
        const score = botLotScore(change.after - change.before, price, flush);
        if (!best || score > best.score) best = { lot, score, price };
      }
      if (best) {
        try {
          const r = await claimLot(db, bot.id, best.lot.id, now);
          log.push(
            `franchise: ${bot.name} ${r.coach ? `hired ${r.coach.name}` : `claimed ${r.player?.name}`} for $${r.price}`,
          );
          lots = await openLots(db, month);
        } catch {
          // Someone beat it to him (or he left the board): it shops again next pass.
        }
      }
    }
  }
  return log;
}
