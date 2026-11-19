"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import { useAuth } from "@/lib/AuthContext";
import { supabase } from "@/lib/supabase";

/**
 * Alternative Modes on the home page: six mode tiles act as tabs. Tapping a
 * tile shows that mode's Play button and its all-time top 5:
 *   - Gauntlet: longest win streak
 *   - Playoff: titles, then finals, semis and runs
 *   - Deficit: wins, then the biggest budget gap won from
 *   - Mystery, Blacktop, Full GM: total wins
 * Losses never cost a spot in any of them, so trying a mode is free.
 * Standings come from every row in public.games with that mode.
 *
 * No auto-rotation: the selected mode only changes when the player taps.
 */

interface ModeInfo {
  /** Matches games.mode as written by saveModeGame. */
  id: string;
  name: string;
  emoji: string;
  color: string;
  href: string;
  tagline: string;
}

const MODES_SRC: ModeInfo[] = [
  { id: "blacktop",    name: "Blacktop",    emoji: "🏀", color: "#06b6d4", href: "/blacktop",    tagline: "3v3 · $15 budget · first to 21" },
  { id: "full-gm",     name: "Full GM",     emoji: "📋", color: "#3b82f6", href: "/full-gm",     tagline: "13-man roster · $100 budget" },
  { id: "gauntlet",    name: "Gauntlet",    emoji: "🔥", color: "#ef4444", href: "/gauntlet",    tagline: "Climb 7 tiers of tougher CPUs" },
  { id: "playoff-run", name: "Playoff",     emoji: "🏆", color: "#eab308", href: "/playoff-run", tagline: "8 GMs · 3 rounds to a title" },
  { id: "deficit",     name: "Deficit",     emoji: "📉", color: "#22c55e", href: "/deficit",     tagline: "Win on a smaller budget" },
  { id: "mystery",     name: "Mystery",     emoji: "❓", color: "#a855f7", href: "/mystery",     tagline: "Players hidden · buy hints" },
];

/** Shuffle on first load so the order is different each visit. */
function shuffleModes(): ModeInfo[] {
  const arr = [...MODES_SRC];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const STORAGE_KEY = "csgm:alt-mode";
const TOP_N = 5;

interface ModeLeaderRow {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  wins: number;
  losses: number;
  net_wins: number;
  /** Gauntlet only: longest consecutive-win streak. */
  best_streak?: number;
  /** Modes with a column table (Playoff, Deficit): one cell per STAT_COLUMNS entry. */
  stats?: StatCell[];
}

interface StatCell {
  text: string;
  /** Dimmed when the GM has nothing here yet. */
  empty: boolean;
}

/**
 * Column-table standings, left to right in ranking order: each column breaks
 * ties in the one before (Deficit's last one ranks fewer games first).
 */
const WINS_COLUMNS = [
  { label: "Wins", title: "Games won" },
  { label: "Played", title: "Games played" },
];

const STAT_COLUMNS: Record<string, { label: string; title: string }[]> = {
  "playoff-run": [
    { label: "🏆", title: "Championships" },
    { label: "Finals", title: "Finals appearances" },
    { label: "Semis", title: "Semifinal appearances" },
    { label: "Runs", title: "Runs played" },
  ],
  mystery: WINS_COLUMNS,
  blacktop: WINS_COLUMNS,
  "full-gm": WINS_COLUMNS,
  deficit: [
    { label: "Wins", title: "Series won" },
    { label: "Best", title: "Biggest budget gap won from" },
    { label: "Played", title: "Games played" },
  ],
};

const STANDINGS_LABEL: Record<string, string> = {
  gauntlet: "best streak",
  "playoff-run": "deepest runs",
  deficit: "total wins",
  mystery: "total wins",
  blacktop: "total wins",
  "full-gm": "total wins",
};

export default function AlternativeModes() {
  const { user } = useAuth();
  // Shuffled after mount: shuffling during render gives the server and the
  // browser different orders (a hydration error). Tiles stay hidden until then.
  const [modes, setModes] = useState(MODES_SRC);
  const [shuffled, setShuffled] = useState(false);
  const [modeId, setModeId] = useState(MODES_SRC[0].id);
  const [rows, setRows] = useState<ModeLeaderRow[] | null>(null);
  const [loading, setLoading] = useState(true);

  const mode = modes.find((m) => m.id === modeId) ?? modes[0];

  // Shuffle the tiles, then restore the last mode the player looked at.
  useEffect(() => {
    const order = shuffleModes();
    let selected = order[0].id;
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && order.some((m) => m.id === saved)) selected = saved;
    } catch {
      /* storage unavailable */
    }
    setModes(order);
    setModeId(selected);
    setShuffled(true);
  }, []);

  function select(id: string) {
    setModeId(id);
    try {
      localStorage.setItem(STORAGE_KEY, id);
    } catch {
      /* storage unavailable */
    }
  }

  useEffect(() => {
    if (!shuffled) return;
    let active = true;
    setLoading(true);
    void fetchModeLeaderboard(mode.id).then((r) => {
      if (!active) return;
      setRows(r);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [mode.id, shuffled]);

  return (
    <section className="w-full text-left">
      <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-neutral-500">Alternative Modes</p>

      {/* Mode tabs */}
      <div className={`grid grid-cols-6 gap-1 transition-opacity ${shuffled ? "opacity-100" : "opacity-0"}`} role="tablist">
        {modes.map((m) => {
          const selected = m.id === mode.id;
          return (
            <button
              key={m.id}
              role="tab"
              aria-selected={selected}
              onClick={() => select(m.id)}
              className="flex flex-col items-center justify-center rounded-lg border px-1 py-2 text-center transition"
              style={{
                borderColor: selected ? m.color : "rgba(245, 158, 11, 0.25)",
                background: selected ? `${m.color}26` : "rgba(245, 158, 11, 0.04)",
              }}
            >
              <span className="text-xs">{m.emoji}</span>
              <span
                className="mt-0.5 text-[9px] font-bold leading-tight"
                style={{ color: selected ? "#fff" : "#fbbf24" }}
              >
                {m.name}
              </span>
            </button>
          );
        })}
      </div>

      {/* Selected mode panel */}
      <div
        className="mt-2 rounded-2xl border p-4"
        style={{
          borderColor: `${mode.color}40`,
          background: `linear-gradient(135deg, ${mode.color}0d, transparent 60%)`,
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-extrabold text-white">
              <span className="mr-1.5">{mode.emoji}</span>
              {mode.name}
            </h2>
            <p className="mt-0.5 text-xs font-medium" style={{ color: mode.color }}>
              {mode.tagline}
            </p>
          </div>
          <Link
            href={mode.href}
            className="shrink-0 rounded-xl px-5 py-2.5 text-sm font-bold text-white transition hover:brightness-125"
            style={{ background: `${mode.color}70` }}
          >
            Play
          </Link>
        </div>

        <div className="mt-3 border-t border-neutral-800/50 pt-3">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-neutral-500">
            Standings · {STANDINGS_LABEL[mode.id] ?? "net wins"}
          </p>
          {loading ? (
            <div className="flex flex-col gap-1.5">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-9 animate-pulse rounded-lg bg-neutral-900/70" />
              ))}
            </div>
          ) : !rows || rows.length === 0 ? (
            <p className="py-4 text-center text-xs text-neutral-600">No games yet. Be the first on the board!</p>
          ) : (
            <ol className="flex flex-col gap-1">
              {STAT_COLUMNS[mode.id] && (
                <li className="flex items-center gap-2.5 px-3 text-[9px] font-bold uppercase tracking-wider text-neutral-600">
                  <span className="w-4 shrink-0" />
                  <span className="flex-1">GM</span>
                  {STAT_COLUMNS[mode.id].map((c) => (
                    <span key={c.label} title={c.title} className="w-10 shrink-0 text-center sm:w-12">
                      {c.label}
                    </span>
                  ))}
                </li>
              )}
              {rows.map((row, i) => {
                const isMe = user?.id === row.user_id;
                return (
                  <li key={row.user_id}>
                    <Link
                      href={`/profile/${row.user_id}`}
                      className={`flex items-center gap-2.5 rounded-lg border px-3 py-1.5 transition hover:border-amber-500/50 ${
                        isMe ? "border-amber-500/40 bg-amber-500/5" : "border-neutral-800/60 bg-neutral-900/30"
                      }`}
                    >
                      <span className="w-4 shrink-0 text-center font-mono text-[10px] font-bold text-neutral-500">{i + 1}</span>
                      <Avatar name={row.display_name} url={row.avatar_url} size={22} />
                      <span className="min-w-0 flex-1 truncate text-xs font-semibold text-white">
                        {row.display_name}
                        {isMe && <span className="ml-1 text-[9px] font-bold uppercase text-amber-400">you</span>}
                      </span>
                      {row.stats ? (
                        row.stats.map((cell, ci) => (
                          <span
                            key={ci}
                            className={`w-10 shrink-0 text-center font-mono text-xs font-bold sm:w-12 ${
                              cell.empty ? "text-neutral-600" : ci === 0 ? "text-amber-400" : "text-neutral-300"
                            }`}
                          >
                            {cell.text}
                          </span>
                        ))
                      ) : mode.id === "gauntlet" && row.best_streak != null ? (
                        <span className="shrink-0 font-mono text-xs font-bold text-amber-400">
                          🔥 {row.best_streak}
                        </span>
                      ) : (
                        <span
                          className={`shrink-0 font-mono text-xs font-bold ${
                            row.net_wins > 0 ? "text-amber-400" : row.net_wins === 0 ? "text-neutral-400" : "text-red-400"
                          }`}
                        >
                          {row.net_wins > 0 ? "+" : ""}{row.net_wins}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </div>
    </section>
  );
}

/**
 * Top GMs for one mode by net wins. Uses the get_mode_leaderboard RPC
 * (supabase/mode-leaderboard.sql) and falls back to aggregating games
 * client-side if the RPC hasn't been created yet.
 */
async function fetchModeLeaderboard(modeId: string): Promise<ModeLeaderRow[]> {
  if (!supabase) return [];

  // Gauntlet: rank by longest consecutive win streak
  if (modeId === "gauntlet") return fetchGauntletStreaks();
  // Playoff: titles, then finals, semis and runs as tiebreakers
  if (modeId === "playoff-run") return fetchPlayoffStandings();
  // Deficit: wins, then the biggest budget gap won from, then fewer games
  if (modeId === "deficit") return fetchDeficitStandings();
  // Mystery, Blacktop, Full GM: wins, then fewer games
  if (modeId === "mystery" || modeId === "blacktop" || modeId === "full-gm") return fetchWinsStandings(modeId);

  const { data, error } = await supabase.rpc("get_mode_leaderboard", { p_mode: modeId, p_limit: TOP_N });
  if (!error && data) {
    return (data as Record<string, unknown>[]).map((r) => ({
      user_id: String(r.user_id),
      display_name: (r.display_name as string) ?? "GM",
      avatar_url: (r.avatar_url as string | null) ?? null,
      wins: Number(r.wins),
      losses: Number(r.losses),
      net_wins: Number(r.net_wins),
    }));
  }

  // Fallback: every game of this mode, aggregated per user.
  const { data: games } = await supabase
    .from("games")
    .select("user_id, user_won")
    .eq("mode", modeId)
    .limit(10000);
  if (!games || games.length === 0) return [];

  const byUser = new Map<string, { wins: number; losses: number }>();
  for (const g of games as { user_id: string; user_won: boolean }[]) {
    const rec = byUser.get(g.user_id) ?? { wins: 0, losses: 0 };
    if (g.user_won) rec.wins++;
    else rec.losses++;
    byUser.set(g.user_id, rec);
  }

  const top = Array.from(byUser.entries())
    .map(([user_id, r]) => ({ user_id, ...r, net_wins: r.wins - r.losses }))
    .sort((a, b) => b.net_wins - a.net_wins || b.wins - a.wins)
    .slice(0, TOP_N);

  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, display_name, avatar_url")
    .in("id", top.map((t) => t.user_id));
  const byId = new Map((profiles ?? []).map((p) => [p.id as string, p]));

  return top.map((t) => ({
    ...t,
    display_name: (byId.get(t.user_id)?.display_name as string) ?? "GM",
    avatar_url: (byId.get(t.user_id)?.avatar_url as string | null) ?? null,
  }));
}

/** Gauntlet leaderboard: longest consecutive win streak per user. */
async function fetchGauntletStreaks(): Promise<ModeLeaderRow[]> {
  if (!supabase) return [];

  // Fetch all gauntlet games ordered by time so we can compute streaks
  const { data: games, error } = await supabase
    .from("games")
    .select("user_id, user_won, played_at")
    .eq("mode", "gauntlet")
    .order("played_at", { ascending: true })
    .limit(10000);
  if (error) console.error("Gauntlet standings:", error.message);
  if (!games || games.length === 0) return [];

  // Group games by user in chronological order, compute longest streak
  const byUser = new Map<string, { wins: number; losses: number; bestStreak: number; currentStreak: number }>();
  for (const g of games as { user_id: string; user_won: boolean }[]) {
    const rec = byUser.get(g.user_id) ?? { wins: 0, losses: 0, bestStreak: 0, currentStreak: 0 };
    if (g.user_won) {
      rec.wins++;
      rec.currentStreak++;
      if (rec.currentStreak > rec.bestStreak) rec.bestStreak = rec.currentStreak;
    } else {
      rec.losses++;
      rec.currentStreak = 0;
    }
    byUser.set(g.user_id, rec);
  }

  const top = Array.from(byUser.entries())
    .map(([user_id, r]) => ({ user_id, wins: r.wins, losses: r.losses, net_wins: r.wins - r.losses, best_streak: r.bestStreak }))
    .sort((a, b) => b.best_streak - a.best_streak || b.wins - a.wins)
    .slice(0, TOP_N);

  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, display_name, avatar_url")
    .in("id", top.map((t) => t.user_id));
  const byId = new Map((profiles ?? []).map((p) => [p.id as string, p]));

  return top.map((t) => ({
    ...t,
    display_name: (byId.get(t.user_id)?.display_name as string) ?? "GM",
    avatar_url: (byId.get(t.user_id)?.avatar_url as string | null) ?? null,
  }));
}

/**
 * How many rounds a saved Playoff run won (0 = out in the quarterfinals,
 * 3 = champion). Bracket saves store "roundsWon-lost" (e.g. "2-1" lost the
 * Finals, "3-0" won it); the very first version stored a 7-game series score
 * ("4-2"), which only tells us whether the run ended in a title.
 */
function playoffRoundsWon(seriesResult: string | null, won: boolean): number {
  if (won) return 3;
  const [a, b] = (seriesResult ?? "").split("-").map(Number);
  if (!Number.isFinite(a) || !Number.isFinite(b) || a + b > 3) return 0;
  return Math.min(Math.max(a, 0), 2);
}

/** Playoff leaderboard: titles, then finals, semis and total runs as tiebreakers. */
async function fetchPlayoffStandings(): Promise<ModeLeaderRow[]> {
  if (!supabase) return [];

  const { data: games, error } = await supabase
    .from("games")
    .select("user_id, user_won, series_result")
    .eq("mode", "playoff-run")
    .limit(10000);
  if (error) console.error("Playoff standings:", error.message);
  if (!games || games.length === 0) return [];

  const byUser = new Map<string, { titles: number; finals: number; semis: number; runs: number; wins: number; losses: number }>();
  for (const g of games as { user_id: string; user_won: boolean; series_result: string | null }[]) {
    const rec = byUser.get(g.user_id) ?? { titles: 0, finals: 0, semis: 0, runs: 0, wins: 0, losses: 0 };
    const rounds = playoffRoundsWon(g.series_result, g.user_won);
    rec.runs++;
    if (rounds >= 1) rec.semis++;
    if (rounds >= 2) rec.finals++;
    if (rounds >= 3) rec.titles++;
    if (g.user_won) rec.wins++;
    else rec.losses++;
    byUser.set(g.user_id, rec);
  }

  const top = Array.from(byUser.entries())
    .map(([user_id, r]) => ({
      user_id,
      wins: r.wins,
      losses: r.losses,
      net_wins: r.wins - r.losses,
      rank: [r.titles, r.finals, r.semis, r.runs],
    }))
    .sort((a, b) => compareRank(a.rank, b.rank))
    .slice(0, TOP_N)
    .map(({ rank, ...t }) => ({ ...t, stats: rank.map((n) => ({ text: String(n), empty: n === 0 })) }));

  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, display_name, avatar_url")
    .in("id", top.map((t) => t.user_id));
  const byId = new Map((profiles ?? []).map((p) => [p.id as string, p]));

  return top.map((t) => ({
    ...t,
    display_name: (byId.get(t.user_id)?.display_name as string) ?? "GM",
    avatar_url: (byId.get(t.user_id)?.avatar_url as string | null) ?? null,
  }));
}

/** Higher wins in each column, left to right. */
function compareRank(a: number[], b: number[]): number {
  for (let i = 0; i < a.length; i++) if (b[i] !== a[i]) return b[i] - a[i];
  return 0;
}

const CPU_BUDGET = 25;

/**
 * Deficit leaderboard: total wins, so playing a hard game never costs you a
 * spot. Ties go to the biggest budget gap won from ($25 minus your budget),
 * then to fewer games played. Games saved before start_budget existed count
 * toward wins and games but have no gap.
 */
async function fetchDeficitStandings(): Promise<ModeLeaderRow[]> {
  if (!supabase) return [];

  type Row = { user_id: string; user_won: boolean; start_budget?: number | null };
  const first = await supabase.from("games").select("user_id, user_won, start_budget").eq("mode", "deficit").limit(10000);
  let games = first.data as Row[] | null;
  let error = first.error;
  if (error) {
    // start_budget column not added yet (supabase/start-budget.sql)
    const retry = await supabase.from("games").select("user_id, user_won").eq("mode", "deficit").limit(10000);
    games = retry.data as Row[] | null;
    error = retry.error;
  }
  if (error) console.error("Deficit standings:", error.message);
  if (!games || games.length === 0) return [];

  const byUser = new Map<string, { wins: number; losses: number; best: number }>();
  for (const g of games as Row[]) {
    const rec = byUser.get(g.user_id) ?? { wins: 0, losses: 0, best: 0 };
    if (g.user_won) {
      rec.wins++;
      if (g.start_budget != null) rec.best = Math.max(rec.best, CPU_BUDGET - g.start_budget);
    } else rec.losses++;
    byUser.set(g.user_id, rec);
  }

  const top = Array.from(byUser.entries())
    .map(([user_id, r]) => ({ user_id, wins: r.wins, losses: r.losses, net_wins: r.wins - r.losses, best: r.best, played: r.wins + r.losses }))
    // Fewer games ranks higher at the very end, so negate it.
    .sort((a, b) => compareRank([a.wins, a.best, -a.played], [b.wins, b.best, -b.played]))
    .slice(0, TOP_N)
    .map(({ best, played, ...t }) => ({
      ...t,
      stats: [
        { text: String(t.wins), empty: t.wins === 0 },
        { text: best > 0 ? `$${best}` : "–", empty: best === 0 },
        { text: String(played), empty: false },
      ],
    }));

  return withProfiles(top);
}

/** Attach display names and avatars. */
async function withProfiles<T extends { user_id: string }>(rows: T[]): Promise<(T & { display_name: string; avatar_url: string | null })[]> {
  if (!supabase || rows.length === 0) return [];
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, display_name, avatar_url")
    .in("id", rows.map((t) => t.user_id));
  const byId = new Map((profiles ?? []).map((p) => [p.id as string, p]));
  return rows.map((t) => ({
    ...t,
    display_name: (byId.get(t.user_id)?.display_name as string) ?? "GM",
    avatar_url: (byId.get(t.user_id)?.avatar_url as string | null) ?? null,
  }));
}

/** Wins-only leaderboard (Mystery, Blacktop, Full GM): total wins, ties to fewer games played. */
async function fetchWinsStandings(modeId: string): Promise<ModeLeaderRow[]> {
  if (!supabase) return [];
  const { data: games, error } = await supabase.from("games").select("user_id, user_won").eq("mode", modeId).limit(10000);
  if (error) console.error(`${modeId} standings:`, error.message);
  if (!games || games.length === 0) return [];

  const byUser = new Map<string, { wins: number; losses: number }>();
  for (const g of games as { user_id: string; user_won: boolean }[]) {
    const rec = byUser.get(g.user_id) ?? { wins: 0, losses: 0 };
    if (g.user_won) rec.wins++;
    else rec.losses++;
    byUser.set(g.user_id, rec);
  }

  const top = Array.from(byUser.entries())
    .map(([user_id, r]) => ({ user_id, ...r, net_wins: r.wins - r.losses }))
    .sort((a, b) => compareRank([a.wins, -(a.wins + a.losses)], [b.wins, -(b.wins + b.losses)]))
    .slice(0, TOP_N)
    .map((t) => ({
      ...t,
      stats: [
        { text: String(t.wins), empty: t.wins === 0 },
        { text: String(t.wins + t.losses), empty: false },
      ],
    }));

  return withProfiles(top);
}
