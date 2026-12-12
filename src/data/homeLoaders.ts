/**
 * The home page's public data (the same for everyone), loaded the same way
 * in the browser and on the server. The server runs them when it builds the
 * home page (app/page.tsx, refreshed every minute), so the page arrives with
 * the cards already filled in; the browser runs them again to freshen up.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { dailyTheme } from "@/domain/progression/dailyThemes";
import { franchiseMoney, franchiseMonth, franchisePlayer, franchiseScore } from "@/domain/modes/franchise";
import { coachById } from "@/domain/modes/franchiseCoach";
import { cleanFillerName, trimFillers } from "@/domain/pvp/fillers";
import { fetchChallengeStandings, type ChallengeStandingRow } from "./gameRecords";
import { currentChallenge } from "@/domain/progression/weeklyChallenge";
import { dailyRanksLosses, seriesMargin } from "@/domain/progression/boardLevels";
import type { Player } from "@/domain/types";

/** Midnight Eastern starting the day `t` is in, as a UTC Date. */
export function easternMidnight(t: Date): Date {
  const inEastern = new Date(t.toLocaleString("en-US", { timeZone: "America/New_York" }));
  const diffMs = t.getTime() - inEastern.getTime();
  inEastern.setHours(0, 0, 0, 0);
  return new Date(inEastern.getTime() + diffMs);
}

/** "2026-11-28" for the Eastern day `t` is in (the key for each day's data). */
export const easternDay = (t = new Date()) => easternMidnight(t).toISOString().slice(0, 10);

// ── Drafts played today ─────────────────────────────────────────

// ── Featured GM ─────────────────────────────────────────────────

export interface FeaturedGm {
  userId: string;
  name: string;
  avatarUrl: string | null;
  title: string | null;
  streak: number;
  wins: number;
  losses: number;
  best: number;
  wonDaily: boolean;
}

/**
 * Yesterday's standout: most wins yesterday (Eastern), then the better
 * record, then the best team built. Winning yesterday's Daily Draft is noted.
 */
export async function loadFeaturedGm(db: SupabaseClient, now = new Date()): Promise<FeaturedGm | null> {
  const today = easternMidnight(now);
  const yesterday = easternMidnight(new Date(today.getTime() - 12 * 3600_000));
  const dailyId = dailyTheme(new Date(today.getTime() - 12 * 3600_000)).theme.id;
  const { data } = await db
    .from("games")
    .select("user_id, user_won, user_avg_rating, user_final_rating, series_result, mode, category, challenge_week")
    .neq("mode", "group") // group games' rows are history only
    .gte("played_at", yesterday.toISOString())
    .lt("played_at", today.toISOString())
    .limit(10000);
  const byUser = new Map<string, { wins: number; losses: number; best: number }>();
  const withLosses = dailyRanksLosses(easternDay(yesterday));
  let dailyTop: { userId: string; won: number; margin: number; rating: number } | null = null;
  for (const g of data ?? []) {
    const uid = g.user_id as string;
    const r = byUser.get(uid) ?? { wins: 0, losses: 0, best: 0 };
    if (g.user_won) r.wins++;
    else r.losses++;
    r.best = Math.max(r.best, Number(g.user_avg_rating) || 0);
    byUser.set(uid, r);
    // The Daily Draft's winner, by the same rule as its standings (loadDailyBoard).
    if ((g.user_won || withLosses) && !g.challenge_week && g.mode === "cpu" && g.category === dailyId) {
      const run = {
        userId: uid,
        won: g.user_won ? 1 : 0,
        margin: withLosses ? seriesMargin(String(g.series_result), Boolean(g.user_won)) : 0,
        rating: finalTeamScore(g),
      };
      const top = dailyTop;
      if (!top || (run.won - top.won || run.margin - top.margin || run.rating - top.rating) > 0) dailyTop = run;
    }
  }
  const ranked = Array.from(byUser.entries()).sort(
    ([, a], [, b]) => b.wins - a.wins || b.wins / (b.wins + b.losses) - a.wins / (a.wins + a.losses) || b.best - a.best,
  );
  if (ranked.length === 0) return null;
  const [userId, stats] = ranked[0];
  const { data: profile } = await db
    .from("profiles")
    .select("display_name, avatar_url, gm_title, streak_count")
    .eq("id", userId)
    .maybeSingle();
  return {
    userId,
    name: (profile?.display_name as string) ?? "GM",
    avatarUrl: (profile?.avatar_url as string | null) ?? null,
    title: (profile?.gm_title as string | null) ?? null,
    streak: Number(profile?.streak_count ?? 0),
    ...stats,
    wonDaily: dailyTop?.userId === userId,
  };
}

// ── Daily Draft standings ───────────────────────────────────────

export interface DailyEntry {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  gmTitle: string | null;
  avgRating: number;
  seriesResult: string;
  userWon: boolean;
  gameId: string;
}

/** Wins first, then the bigger margin (src/domain/progression/boardLevels seriesMargin); 0 for a tie. */
function compareDailyRuns(a: { r: Record<string, unknown> }, b: { r: Record<string, unknown> }): number {
  const won = (x: { r: Record<string, unknown> }) => (x.r.user_won ? 1 : 0);
  const margin = (x: { r: Record<string, unknown> }) => seriesMargin(String(x.r.series_result), Boolean(x.r.user_won));
  return won(b) - won(a) || margin(b) - margin(a);
}

/** A game's final power (chemistry in), as its results screen shows it; older games saved only the average. */
const finalTeamScore = (r: Record<string, unknown>): number => Number(r.user_final_rating ?? r.user_avg_rating) || 0;

/**
 * One day's Daily Draft board, best first (fillers only where real GMs haven't
 * reached): each GM's best game. Up to the new board rules only wins counted,
 * by team power; from them every game counts, wins first, then margin, then
 * team power (src/domain/progression/boardLevels).
 */
export async function loadDailyBoard(
  db: SupabaseClient,
  day: { themeId: string; from: Date; to: Date | null },
  paid: number,
): Promise<DailyEntry[]> {
  const withLosses = dailyRanksLosses(easternDay(new Date(day.from.getTime() + 12 * 3600_000)));
  let q = db
    .from("games")
    .select(
      "id, user_id, user_avg_rating, user_final_rating, series_result, user_won, played_at, profiles!inner(display_name, avatar_url, gm_title)",
    )
    .eq("category", day.themeId)
    // The Daily Draft itself, not a Gauntlet round or head-to-head game that drew the same pool.
    .eq("mode", "cpu")
    .is("challenge_week", null)
    .gte("played_at", day.from.toISOString());
  if (!withLosses) q = q.eq("user_won", true);
  if (day.to) q = q.lt("played_at", day.to.toISOString());
  // A day is a few dozen games; with losses in, read them all and rank here (margin isn't a column).
  const { data } = await q
    .order("user_final_rating", { ascending: false, nullsFirst: false })
    .order("user_avg_rating", { ascending: false })
    .limit(withLosses ? 500 : 40);
  if (!data) return [];
  // Re-sorted on the score shown, for any older game that saved only the average.
  const rows = (data as Record<string, unknown>[])
    .map((r) => ({ r, score: finalTeamScore(r) }))
    .sort(
      (a, b) =>
        (withLosses ? compareDailyRuns(a, b) : 0) ||
        b.score - a.score ||
        String(a.r.played_at).localeCompare(String(b.r.played_at)),
    );
  const seen = new Set<string>();
  const top: DailyEntry[] = [];
  for (const { r, score } of rows) {
    const uid = r.user_id as string;
    if (seen.has(uid)) continue;
    seen.add(uid);
    const profile = r.profiles as Record<string, unknown> | null;
    top.push({
      userId: uid,
      displayName: cleanFillerName(uid, (profile?.display_name as string) ?? "GM"),
      avatarUrl: (profile?.avatar_url as string) ?? null,
      gmTitle: (profile?.gm_title as string) ?? null,
      avgRating: score,
      seriesResult: r.series_result as string,
      userWon: Boolean(r.user_won),
      gameId: r.id as string,
    });
  }
  return trimFillers(top, (e) => e.userId, paid);
}

/** Today's Daily Draft: which theme, and the window to read. */
export function todaysDaily(now = new Date()) {
  return { themeId: dailyTheme(now).theme.id, from: easternMidnight(now), to: null };
}

// ── Franchise ───────────────────────────────────────────────────

export interface ScoredTeam {
  id: string;
  score: number;
  /** Money the GM has left to spend (what's left after showing up and buying). */
  money?: number;
  /** The top teams' GMs, for the home card's standings (the rest are only counted). */
  name?: string;
  avatar?: string | null;
}

/** How many of the top teams come with their GM's name and avatar. */
export const FRANCHISE_NAMED = 10;

/**
 * Every Franchise team this month, scored (with facilities), best first.
 * Needs the server's client: what each GM has left depends on their
 * check-ins, which only they can read. Browsers use fetchFranchiseTable.
 */
export async function loadFranchiseTable(db: SupabaseClient, month = franchiseMonth()): Promise<ScoredTeam[] | null> {
  const [{ data, error }, { data: checkins }] = await Promise.all([
    db.from("franchise_teams").select("user_id, roster, coach, spent, joined_day").eq("month", month).limit(2000),
    db.from("franchise_checkins").select("user_id").eq("month", month).limit(100000),
  ]);
  if (error) return null;
  const shown = new Map<string, number>();
  for (const c of checkins ?? []) shown.set(c.user_id as string, (shown.get(c.user_id as string) ?? 0) + 1);
  const table: ScoredTeam[] = (
    (data ?? []) as {
      user_id: string;
      roster: { player_id: number; season?: number }[];
      coach?: { id: string } | null;
      spent: number;
      joined_day: number;
    }[]
  )
    .map((t) => {
      const money = franchiseMoney(t.joined_day, shown.get(t.user_id) ?? 1, t.spent);
      return {
        id: t.user_id,
        score: franchiseScore(
          (t.roster ?? []).map((l) => franchisePlayer(l.player_id, l.season)).filter((p): p is Player => !!p),
          money,
          month,
          coachById(t.coach?.id),
        ),
        money,
      };
    })
    .sort((a, b) => b.score - a.score);
  const top = table.slice(0, FRANCHISE_NAMED).map((t) => t.id);
  if (top.length === 0) return table;
  const { data: profiles } = await db.from("profiles").select("id, display_name, avatar_url").in("id", top);
  const byId = new Map((profiles ?? []).map((p) => [p.id as string, p]));
  return table.map((t, i) =>
    i < FRANCHISE_NAMED
      ? {
          ...t,
          name: (byId.get(t.id)?.display_name as string) || "GM",
          avatar: (byId.get(t.id)?.avatar_url as string | null) ?? null,
        }
      : t,
  );
}

/** The same table from the browser, through the API (cached for a minute). */
export async function fetchFranchiseTable(): Promise<ScoredTeam[] | null> {
  try {
    const res = await fetch("/api/franchise?view=table");
    if (!res.ok) return null;
    return ((await res.json()) as { table: ScoredTeam[] | null }).table;
  } catch {
    return null;
  }
}

// ── Everything for the server-built page ────────────────────────

export interface HomeSeed {
  /** The Eastern day it was built for. */
  day: string;
  featured: FeaturedGm | null | undefined;
  daily: { themeId: string; rows: DailyEntry[] } | null;
  weekly: { week: string; rows: ChallengeStandingRow[] } | null;
  franchise: { month: string; table: ScoredTeam[] } | null;
}

/** All of it at once, each part given up on (left for the browser) if slow or failing. */
export async function loadHomeSeed(db: SupabaseClient, paidDaily: number, timeoutMs = 2500): Promise<HomeSeed> {
  const within = <T>(p: Promise<T>): Promise<T | undefined> =>
    Promise.race([p.catch(() => undefined), new Promise<undefined>((r) => setTimeout(() => r(undefined), timeoutMs))]);
  const daily = todaysDaily();
  const week = currentChallenge(new Date()).week;
  const month = franchiseMonth();
  const [featured, dailyRows, weekly, franchise] = await Promise.all([
    within(loadFeaturedGm(db)),
    within(loadDailyBoard(db, daily, paidDaily)),
    within(fetchChallengeStandings(db, week)),
    within(loadFranchiseTable(db, month)),
  ]);
  return {
    day: easternDay(),
    featured,
    daily: dailyRows ? { themeId: daily.themeId, rows: dailyRows } : null,
    weekly: weekly && weekly.ok ? { week, rows: weekly.rows } : null,
    franchise: franchise ? { month, table: franchise } : null,
  };
}
