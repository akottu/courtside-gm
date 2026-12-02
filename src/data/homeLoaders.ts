/**
 * The home page's public data (the same for everyone), loaded the same way
 * in the browser and on the server. The server runs them when it builds the
 * home page (app/page.tsx, refreshed every minute), so the page arrives with
 * the cards already filled in; the browser runs them again to freshen up.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { dailyTheme } from "@/domain/progression/dailyThemes";
import { franchiseMoney, franchiseMonth, franchisePlayer, franchiseScore } from "@/domain/modes/franchise";
import { cleanFillerName, trimFillers } from "@/domain/pvp/fillers";
import { fetchChallengeStandings, type ChallengeStandingRow } from "./gameRecords";
import { currentChallenge } from "@/domain/progression/weeklyChallenge";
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

/**
 * Drafts played since midnight Eastern, by anyone (people and AI GMs), no
 * padding. A head-to-head game saves a row for each side, so those count once.
 */
export async function loadDraftsToday(db: SupabaseClient): Promise<number | null> {
  const since = easternMidnight(new Date()).toISOString();
  const [solo, h2h] = await Promise.all([
    db
      .from("games")
      .select("id", { count: "exact", head: true })
      .gte("played_at", since)
      .not("mode", "in", "(pvp_async,pvp_live)"),
    db
      .from("games")
      .select("id", { count: "exact", head: true })
      .gte("played_at", since)
      .in("mode", ["pvp_async", "pvp_live"]),
  ]);
  if (solo.count === null || h2h.count === null) return null;
  return solo.count + Math.ceil(h2h.count / 2);
}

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
export async function loadFeaturedGm(db: SupabaseClient): Promise<FeaturedGm | null> {
  const today = easternMidnight(new Date());
  const yesterday = easternMidnight(new Date(today.getTime() - 12 * 3600_000));
  const dailyId = dailyTheme(new Date(today.getTime() - 12 * 3600_000)).theme.id;
  const { data } = await db
    .from("games")
    .select("user_id, user_won, user_avg_rating, user_final_rating, mode, category, challenge_week")
    .gte("played_at", yesterday.toISOString())
    .lt("played_at", today.toISOString())
    .limit(10000);
  const byUser = new Map<string, { wins: number; losses: number; best: number }>();
  let dailyTop: { userId: string; rating: number } | null = null;
  for (const g of data ?? []) {
    const uid = g.user_id as string;
    const r = byUser.get(uid) ?? { wins: 0, losses: 0, best: 0 };
    if (g.user_won) r.wins++;
    else r.losses++;
    r.best = Math.max(r.best, Number(g.user_avg_rating) || 0);
    byUser.set(uid, r);
    // The Daily Draft's winner, by the same rule as its standings (loadDailyBoard).
    if (g.user_won && !g.challenge_week && g.mode === "cpu" && g.category === dailyId) {
      const rating = finalTeamScore(g);
      if (!dailyTop || rating > dailyTop.rating) dailyTop = { userId: uid, rating };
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

/** A game's final team score (chemistry in), as its results screen shows it; older games saved only the average. */
const finalTeamScore = (r: Record<string, unknown>): number => Number(r.user_final_rating ?? r.user_avg_rating) || 0;

/** Every winner of one day's Daily Draft, best team first (fillers only where real GMs haven't reached). */
export async function loadDailyBoard(
  db: SupabaseClient,
  day: { themeId: string; from: Date; to: Date | null },
  paid: number,
): Promise<DailyEntry[]> {
  let q = db
    .from("games")
    .select(
      "id, user_id, user_avg_rating, user_final_rating, series_result, user_won, profiles!inner(display_name, avatar_url, gm_title)",
    )
    .eq("category", day.themeId)
    // The Daily Draft itself, not a Gauntlet round or head-to-head game that drew the same pool.
    .eq("mode", "cpu")
    .eq("user_won", true)
    .is("challenge_week", null)
    .gte("played_at", day.from.toISOString());
  if (day.to) q = q.lt("played_at", day.to.toISOString());
  const { data } = await q
    .order("user_final_rating", { ascending: false, nullsFirst: false })
    .order("user_avg_rating", { ascending: false })
    .limit(40);
  if (!data) return [];
  // Re-sorted on the score shown, for any older game that saved only the average.
  const rows = (data as Record<string, unknown>[])
    .map((r) => ({ r, score: finalTeamScore(r) }))
    .sort((a, b) => b.score - a.score);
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
}

/**
 * Every Franchise team this month, scored (with facilities), best first.
 * Needs the server's client: what each GM has left depends on their
 * check-ins, which only they can read. Browsers use fetchFranchiseTable.
 */
export async function loadFranchiseTable(db: SupabaseClient, month = franchiseMonth()): Promise<ScoredTeam[] | null> {
  const [{ data, error }, { data: checkins }] = await Promise.all([
    db.from("franchise_teams").select("user_id, roster, spent, joined_day").eq("month", month).limit(2000),
    db.from("franchise_checkins").select("user_id").eq("month", month).limit(100000),
  ]);
  if (error) return null;
  const shown = new Map<string, number>();
  for (const c of checkins ?? []) shown.set(c.user_id as string, (shown.get(c.user_id as string) ?? 0) + 1);
  return (
    (data ?? []) as {
      user_id: string;
      roster: { player_id: number; season?: number }[];
      spent: number;
      joined_day: number;
    }[]
  )
    .map((t) => ({
      id: t.user_id,
      score: franchiseScore(
        (t.roster ?? []).map((l) => franchisePlayer(l.player_id, l.season)).filter((p): p is Player => !!p),
        franchiseMoney(t.joined_day, shown.get(t.user_id) ?? 1, t.spent),
      ),
    }))
    .sort((a, b) => b.score - a.score);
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
  draftsToday: number | null;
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
  const [draftsToday, featured, dailyRows, weekly, franchise] = await Promise.all([
    within(loadDraftsToday(db)),
    within(loadFeaturedGm(db)),
    within(loadDailyBoard(db, daily, paidDaily)),
    within(fetchChallengeStandings(db, week)),
    within(loadFranchiseTable(db, month)),
  ]);
  return {
    day: easternDay(),
    draftsToday: draftsToday ?? null,
    featured,
    daily: dailyRows ? { themeId: daily.themeId, rows: dailyRows } : null,
    weekly: weekly && weekly.ok ? { week, rows: weekly.rows } : null,
    franchise: franchise ? { month, table: franchise } : null,
  };
}
