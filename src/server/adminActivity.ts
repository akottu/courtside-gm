import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { BOT_IDS, isBot } from "@/domain/pvp/bots";
import { isCpuSeatId } from "@/domain/cpu/cpu";
import { isUuid } from "@/domain/ids";
import {
  ACTIVITY_PAGE_SIZE,
  sourcesFor,
  toActivityGame,
  matchModeOf,
  type MatchForFeed,
  toGroupActivity,
  toPuzzleActivity,
  toFranchiseActivity,
  type ActivityGame,
  type FranchiseClaimIn,
  type ActivityPage,
  type ActivityRowIn,
  type ActivitySources,
  type ActivityWho,
  type GroupRowIn,
  type GroupSeatIn,
  type ModeFilter,
  type PuzzleRowIn,
  type PuzzleSource,
} from "@/domain/site/activityFeed";
import { easternDayHour, type Audience } from "@/domain/site/analyticsReport";
import { franchisePlayer } from "@/domain/modes/franchise";
import { eraLabel } from "@/domain/types";
import { isHeadToHead } from "@/domain/modes/storedModes";

const COLUMNS =
  "id, played_at, user_id, mode, category, opponent_name, cpu_tier, series_result, user_won, user_avg_rating, cpu_avg_rating, user_final_rating, cpu_final_rating, rating_change, challenge_week";
const BOT_LIST = `(${BOT_IDS.join(",")})`;

/** What every source reads: newest first, older than the cursor, one more than a page (to tell if there's more). */
const PER_SOURCE = ACTIVITY_PAGE_SIZE + 1;

type Profile = { name: string; avatar: string | null };
type Who = (userId: string) => ActivityWho;

function check<T>(res: { data: T | null; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return (res.data ?? []) as T;
}

/** The PostgREST filter that keeps the audience's players: [operator, value] on the player column, or null. */
function audienceFilter(who: Audience): ["not.in" | "in", string] | null {
  if (who === "people") return ["not.in", BOT_LIST];
  if (who === "ai") return ["in", BOT_LIST];
  return null;
}

/** The newest drafts saved as games rows, in the filter's modes. */
async function gamesPage(db: SupabaseClient, sources: ActivitySources, who: Audience, before: string | null) {
  if (sources.games === "none") return [] as ActivityRowIn[];
  // Group games come from the group tables; their games rows (mode "group") would show them twice.
  let query = db.from("games").select(COLUMNS).neq("mode", "group");
  const only = audienceFilter(who);
  if (only) query = query.filter("user_id", only[0], only[1]);
  if (sources.games && "in" in sources.games) query = query.in("mode", sources.games.in);
  if (sources.games && "notIn" in sources.games)
    query = query.not("mode", "in", `(${sources.games.notIn.map((m) => `"${m}"`).join(",")})`);
  if (before) query = query.lt("played_at", before);
  return check(await query.order("played_at", { ascending: false }).limit(PER_SOURCE), "games") as ActivityRowIn[];
}

const PUZZLE_TABLES: Record<PuzzleSource, { table: string; columns: string }> = {
  "perfect-team": {
    table: "puzzle_attempts",
    columns: "user_id, puzzle_id, score, result, rating_change, created_at",
  },
  "higher-lower": { table: "higher_lower_runs", columns: "id, user_id, daily, streak, created_at" },
  "beat-the-number": {
    table: "beat_number_results",
    columns: "day, user_id, cost, won, series_result, par, created_at",
  },
  "rescue-job": {
    table: "rescue_job_results",
    columns: "day, user_id, won, series_result, team_score, cpu_score, created_at",
  },
};

/** The newest plays of one daily puzzle. */
async function puzzlePage(db: SupabaseClient, source: PuzzleSource, who: Audience, before: string | null) {
  const { table, columns } = PUZZLE_TABLES[source];
  let query = db.from(table).select(columns);
  // puzzle_attempts also keeps the other daily puzzles' rated tries ("<format>:<day>"); those are read from their own tables.
  if (source === "perfect-team") query = query.not("puzzle_id", "like", "%:%");
  const only = audienceFilter(who);
  if (only) query = query.filter("user_id", only[0], only[1]);
  if (before) query = query.lt("created_at", before);
  const rows = check(
    await query.order("created_at", { ascending: false }).limit(PER_SOURCE),
    table,
  ) as unknown as Record<string, unknown>[];
  return rows.map((r) => ({ ...r, source }) as unknown as PuzzleRowIn);
}

/** The newest Franchise signings (players claimed off the board), each with the player looked up. */
async function franchisePage(db: SupabaseClient, sources: ActivitySources, who: Audience, before: string | null) {
  if (!sources.franchise) return [] as FranchiseClaimIn[];
  let query = db
    .from("franchise_lots")
    .select("id, month, tier, player_id, season, price_paid, claimed_by, claimed_at")
    .not("claimed_by", "is", null);
  const only = audienceFilter(who);
  if (only) query = query.filter("claimed_by", only[0], only[1]);
  if (before) query = query.lt("claimed_at", before);
  const rows = check(await query.order("claimed_at", { ascending: false }).limit(PER_SOURCE), "franchise_lots") as {
    id: string;
    month: string;
    tier: string;
    player_id: number;
    season: number | null;
    price_paid: number | null;
    claimed_by: string;
    claimed_at: string;
  }[];
  return rows.map((r): FranchiseClaimIn => {
    const p = franchisePlayer(r.player_id, r.season);
    return {
      id: r.id,
      user_id: r.claimed_by,
      claimed_at: r.claimed_at,
      month: r.month,
      tier: r.tier,
      price_paid: r.price_paid ?? 0,
      player: p ? { label: `${eraLabel(p)} ${p.name}`, rating: p.rating } : null,
    };
  });
}

/** The newest finished group games in the filter's modes, with the people in each (not the CPU seats). */
async function groupsPage(db: SupabaseClient, sources: ActivitySources, who: Audience, before: string | null) {
  if (sources.groups && sources.groups.length === 0) return [];
  let query = db.from("group_matches").select("id, mode, category, last_move_at").eq("status", "done");
  if (sources.groups) query = query.in("mode", sources.groups);
  if (before) query = query.lt("last_move_at", before);
  const groups = check(
    await query.order("last_move_at", { ascending: false }).limit(PER_SOURCE),
    "group_matches",
  ) as GroupRowIn[];
  if (!groups.length) return [];
  const seats = check(
    await db
      .from("group_members")
      .select("match_id, user_id, name, place, rating_change")
      .in(
        "match_id",
        groups.map((g) => g.id),
      ),
    "group_members",
  ) as (GroupSeatIn & { match_id: string })[];
  return groups.map((group) => {
    const all = seats.filter((s) => s.match_id === group.id);
    const people = all.filter((s) => !isCpuSeatId(s.user_id) && (who === "all" || (who === "ai") === isBot(s.user_id)));
    return { group, field: all.length, people };
  });
}

/**
 * A page of every play on the site, newest first: drafts saved as games rows,
 * the daily puzzles, finished group games (a row per person in it) and
 * Franchise signings. Real
 * users (admins marked), AI GMs or both, in a mode or group of modes, older
 * than `before`.
 */
const H2H_MODES = new Set(["pvp_async", "pvp_live"]);

export async function adminActivity(
  db: SupabaseClient,
  who: Audience,
  mode: ModeFilter,
  before: string | null,
  today: string,
  now: Date,
): Promise<ActivityPage> {
  const sources = sourcesFor(mode);
  if (!sources) throw new Error(`unknown mode filter: ${mode}`);
  const [games, puzzles, groups, signings, admins, counts] = await Promise.all([
    gamesPage(db, sources, who, before),
    Promise.all(sources.puzzles.map((p) => puzzlePage(db, p, who, before))),
    groupsPage(db, sources, who, before),
    franchisePage(db, sources, who, before),
    db.from("admins").select("user_id"),
    todayCounts(db, sources, today, now),
  ]);
  const staff = new Set((admins.data ?? []).map((a) => a.user_id as string));
  const whoOf: Who = (id) => (isBot(id) ? "ai" : staff.has(id) ? "admin" : "person");

  // Newest first across every source; a group game's people share its time, so a page never splits one.
  type Item = { at: string; userId: string; make: (p: Profile | undefined) => ActivityGame };
  const items: Item[] = [
    ...games.map((r) => ({
      at: r.played_at,
      userId: r.user_id,
      make: (p: Profile | undefined) => toActivityGame(r, p, whoOf(r.user_id)),
    })),
    ...puzzles.flat().map((r) => ({
      at: r.created_at,
      userId: r.user_id,
      make: (p: Profile | undefined) => toPuzzleActivity(r, p, whoOf(r.user_id)),
    })),
    ...groups.flatMap(({ group, field, people }) =>
      people.map((seat) => ({
        at: group.last_move_at,
        userId: seat.user_id,
        make: (p: Profile | undefined) => toGroupActivity(group, seat, field, p, whoOf(seat.user_id)),
      })),
    ),
    ...signings.map((r) => ({
      at: r.claimed_at,
      userId: r.user_id,
      make: (p: Profile | undefined) => toFranchiseActivity(r, p, whoOf(r.user_id)),
    })),
  ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  let cut = Math.min(items.length, ACTIVITY_PAGE_SIZE);
  while (cut > 0 && cut < items.length && items[cut].at === items[cut - 1].at) cut++;
  const shown = items.slice(0, cut);
  // More to come if any source had a row past what's shown.
  const more =
    items.length > cut ||
    games.length > ACTIVITY_PAGE_SIZE ||
    puzzles.some((p) => p.length > ACTIVITY_PAGE_SIZE) ||
    groups.length > ACTIVITY_PAGE_SIZE ||
    signings.length > ACTIVITY_PAGE_SIZE;

  // Head-to-head games are all saved as "pvp_async": name each by its match's mode instead.
  const shownIds = new Set(shown.map((i) => i.at + i.userId));
  const h2h = games.filter((r) => H2H_MODES.has(r.mode) && shownIds.has(r.played_at + r.user_id));
  const matchModes = new Map<string, string>();
  if (h2h.length > 0) {
    const players = Array.from(new Set(h2h.map((r) => r.user_id))).join(",");
    const times = h2h.map((r) => Date.parse(r.played_at));
    const { data: matches, error: matchError } = await db
      .from("matches")
      .select("host_id, guest_id, category, mode, last_move_at")
      .eq("status", "done")
      .gte("last_move_at", new Date(Math.min(...times) - 15 * 60_000).toISOString())
      .lte("last_move_at", new Date(Math.max(...times) + 15 * 60_000).toISOString())
      .or(`host_id.in.(${players}),guest_id.in.(${players})`)
      .limit(500);
    if (matchError) throw new Error(`matches: ${matchError.message}`);
    for (const r of h2h) {
      const m = matchModeOf(r, (matches ?? []) as MatchForFeed[]);
      if (m) matchModes.set(r.id, m);
    }
  }

  // Guests in group games have no profile; their seat name stands.
  const ids = Array.from(new Set(shown.map((i) => i.userId))).filter((id) => isUuid(id));
  const { data: people, error } = ids.length
    ? await db.from("profiles").select("id, display_name, avatar_url").in("id", ids)
    : { data: [], error: null };
  if (error) throw new Error(`profiles: ${error.message}`);
  const byId = new Map(
    (people ?? []).map((p) => [
      p.id as string,
      { name: (p.display_name as string | null) ?? "Unnamed GM", avatar: p.avatar_url as string | null },
    ]),
  );

  return {
    games: shown.map((i) => {
      const game = i.make(byId.get(i.userId));
      const played = matchModes.get(game.id);
      return played ? { ...game, mode: played } : game;
    }),
    next: more && shown.length ? shown[shown.length - 1].at : null,
    today: counts,
  };
}

/**
 * Today (Eastern) in the filter's modes: plays by real users and by AI GMs,
 * and games counted once (a head-to-head game saves a row for each side). A
 * Franchise signing is a play, not a game.
 * Reads at most a day and a bit of rows from each source.
 */
async function todayCounts(db: SupabaseClient, sources: ActivitySources, today: string, now: Date) {
  const since = new Date(now.getTime() - 30 * 3600_000).toISOString();
  const counts = { people: 0, ai: 0, drafts: 0 };
  const tally = (rows: { user_id: string; at: string }[]) => {
    for (const r of rows) {
      if (easternDayHour(r.at).day !== today) continue;
      if (isBot(r.user_id)) counts.ai++;
      else counts.people++;
      counts.drafts++;
    }
  };
  const reads: Promise<void>[] = [];
  if (sources.games !== "none") {
    const g = sources.games;
    reads.push(
      (async () => {
        let q = db.from("games").select("played_at, user_id, mode").gte("played_at", since).limit(10_000);
        if (g && "in" in g) q = q.in("mode", g.in);
        if (g && "notIn" in g) q = q.not("mode", "in", `(${g.notIn.map((m) => `"${m}"`).join(",")})`);
        const rows = check(await q, "today") as { played_at: string; user_id: string; mode: string }[];
        let h2h = 0;
        for (const r of rows) {
          if (easternDayHour(r.played_at).day !== today) continue;
          if (isBot(r.user_id)) counts.ai++;
          else counts.people++;
          if (isHeadToHead(r)) h2h++;
          else counts.drafts++;
        }
        counts.drafts += Math.ceil(h2h / 2);
      })(),
    );
  }
  for (const p of sources.puzzles) {
    const { table } = PUZZLE_TABLES[p];
    reads.push(
      (async () => {
        let q = db.from(table).select("user_id, created_at").gte("created_at", since);
        if (p === "perfect-team") q = q.not("puzzle_id", "like", "%:%");
        const rows = check(await q.limit(10_000), table) as { user_id: string; created_at: string }[];
        tally(rows.map((r) => ({ user_id: r.user_id, at: r.created_at })));
      })(),
    );
  }
  if (!(sources.groups && sources.groups.length === 0)) {
    const modes = sources.groups;
    reads.push(
      (async () => {
        let q = db.from("group_matches").select("id, last_move_at").eq("status", "done").gte("last_move_at", since);
        if (modes) q = q.in("mode", modes);
        const groups = check(await q.limit(1000), "today groups") as { id: string; last_move_at: string }[];
        const todays = groups.filter((g) => easternDayHour(g.last_move_at).day === today);
        if (!todays.length) return;
        const seats = check(
          await db
            .from("group_members")
            .select("user_id")
            .in(
              "match_id",
              todays.map((g) => g.id),
            ),
          "today seats",
        ) as { user_id: string }[];
        for (const s of seats) {
          if (isCpuSeatId(s.user_id)) continue;
          if (isBot(s.user_id)) counts.ai++;
          else counts.people++;
        }
        counts.drafts += todays.length;
      })(),
    );
  }
  if (sources.franchise) {
    reads.push(
      (async () => {
        const rows = check(
          await db.from("franchise_lots").select("claimed_by, claimed_at").gte("claimed_at", since).limit(10_000),
          "today franchise",
        ) as { claimed_by: string | null; claimed_at: string }[];
        for (const r of rows) {
          if (!r.claimed_by || easternDayHour(r.claimed_at).day !== today) continue;
          if (isBot(r.claimed_by)) counts.ai++;
          else counts.people++;
        }
      })(),
    );
  }
  await Promise.all(reads);
  return counts;
}
