"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import { useAuth } from "@/lib/AuthContext";
import { supabase } from "@/lib/supabase";

/**
 * Alternative Modes on the home page: six mode tiles act as tabs. Tapping a
 * tile shows that mode's Play button and its all-time standings — top 5 GMs
 * by net wins (wins minus losses), the same ranking as the standard
 * leaderboard. Standings come from every row in public.games with that mode.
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
  /** How the standings rank: net wins, or best single-run win streak. */
  ranking?: "net" | "streak";
}

const MODES: ModeInfo[] = [
  { id: "blacktop",    name: "Blacktop",    emoji: "🏀", color: "#06b6d4", href: "/blacktop",    tagline: "3v3 · $15 budget · first to 21" },
  { id: "full-gm",     name: "Full GM",     emoji: "📋", color: "#3b82f6", href: "/full-gm",     tagline: "13-man roster · $100 budget" },
  { id: "gauntlet",    name: "Gauntlet",    emoji: "🔥", color: "#ef4444", href: "/gauntlet",    tagline: "Climb 7 tiers of tougher CPUs", ranking: "streak" },
  { id: "playoff-run", name: "Playoff",     emoji: "🏆", color: "#eab308", href: "/playoff-run", tagline: "4 rounds to a title" },
  { id: "deficit",     name: "Deficit",     emoji: "📉", color: "#22c55e", href: "/deficit",     tagline: "Win on a smaller budget" },
  { id: "mystery",     name: "Mystery",     emoji: "❓", color: "#a855f7", href: "/mystery",     tagline: "Players hidden · buy hints" },
];

const STORAGE_KEY = "csgm:alt-mode";
const TOP_N = 5;

interface ModeLeaderRow {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  /** Small grey stat: "3-2" record, or "4 runs" for streak modes. */
  detail: string;
  /** The ranked number: net wins, or best streak. */
  score: number;
}

export default function AlternativeModes() {
  const { user } = useAuth();
  const [modeId, setModeId] = useState(MODES[0].id);
  const [rows, setRows] = useState<ModeLeaderRow[] | null>(null);
  const [loading, setLoading] = useState(true);

  const mode = MODES.find((m) => m.id === modeId) ?? MODES[0];

  // Restore the last mode the player looked at.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && MODES.some((m) => m.id === saved)) setModeId(saved);
    } catch {
      /* storage unavailable */
    }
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
    let active = true;
    setLoading(true);
    void (mode.ranking === "streak" ? fetchStreakLeaderboard(mode.id) : fetchModeLeaderboard(mode.id)).then((r) => {
      if (!active) return;
      setRows(r);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [mode.id, mode.ranking]);

  return (
    <section className="w-full text-left">
      <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-neutral-500">Alternative Modes</p>

      {/* Mode tabs */}
      <div className="grid grid-cols-6 gap-1" role="tablist">
        {MODES.map((m) => {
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
            Standings · {mode.ranking === "streak" ? "longest win streak" : "net wins"}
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
                      <span className="shrink-0 font-mono text-[11px] text-neutral-500">{row.detail}</span>
                      {mode.ranking === "streak" ? (
                        <span className="w-10 shrink-0 text-right font-mono text-xs font-bold text-amber-400">
                          {row.score}W
                        </span>
                      ) : (
                        <span
                          className={`w-8 shrink-0 text-right font-mono text-xs font-bold ${
                            row.score > 0 ? "text-amber-400" : row.score === 0 ? "text-neutral-400" : "text-red-400"
                          }`}
                        >
                          {row.score > 0 ? "+" : ""}
                          {row.score}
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

  const { data, error } = await supabase.rpc("get_mode_leaderboard", { p_mode: modeId, p_limit: TOP_N });
  if (!error && data) {
    // bigint columns can arrive as strings from PostgREST.
    return (data as Record<string, unknown>[]).map((r) => ({
      user_id: String(r.user_id),
      display_name: (r.display_name as string) ?? "GM",
      avatar_url: (r.avatar_url as string | null) ?? null,
      detail: `${Number(r.wins)}-${Number(r.losses)}`,
      score: Number(r.net_wins),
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

  return withProfiles(
    top.map((t) => ({ user_id: t.user_id, detail: `${t.wins}-${t.losses}`, score: t.net_wins }))
  );
}

/**
 * Top GMs by their longest single run (Gauntlet). Each saved game is one run,
 * with one series_log entry per round; rounds the user won = the streak.
 * Uses get_gauntlet_leaderboard (supabase/gauntlet-leaderboard.sql), else
 * aggregates client-side.
 */
async function fetchStreakLeaderboard(modeId: string): Promise<ModeLeaderRow[]> {
  if (!supabase) return [];

  const runsLabel = (n: number) => (n === 1 ? "1 run" : `${n} runs`);

  const { data, error } = await supabase.rpc("get_gauntlet_leaderboard", { p_limit: TOP_N });
  if (!error && data) {
    return (data as Record<string, unknown>[]).map((r) => ({
      user_id: String(r.user_id),
      display_name: (r.display_name as string) ?? "GM",
      avatar_url: (r.avatar_url as string | null) ?? null,
      detail: runsLabel(Number(r.runs)),
      score: Number(r.best_streak),
    }));
  }

  const { data: games } = await supabase
    .from("games")
    .select("user_id, series_log")
    .eq("mode", modeId)
    .limit(10000);
  if (!games || games.length === 0) return [];

  const byUser = new Map<string, { best: number; runs: number }>();
  for (const g of games as { user_id: string; series_log: unknown }[]) {
    const log = Array.isArray(g.series_log) ? (g.series_log as { winner?: string }[]) : [];
    const streak = log.filter((r) => r?.winner === "user").length;
    const rec = byUser.get(g.user_id) ?? { best: 0, runs: 0 };
    rec.best = Math.max(rec.best, streak);
    rec.runs++;
    byUser.set(g.user_id, rec);
  }

  const top = Array.from(byUser.entries())
    .filter(([, r]) => r.best > 0)
    .sort(([, a], [, b]) => b.best - a.best || a.runs - b.runs)
    .slice(0, TOP_N);

  return withProfiles(top.map(([user_id, r]) => ({ user_id, detail: runsLabel(r.runs), score: r.best })));
}

/** Attach display names and avatars to fallback-computed rows. */
async function withProfiles(
  rows: { user_id: string; detail: string; score: number }[]
): Promise<ModeLeaderRow[]> {
  if (!supabase || rows.length === 0) return [];
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, display_name, avatar_url")
    .in("id", rows.map((r) => r.user_id));
  const byId = new Map((profiles ?? []).map((p) => [p.id as string, p]));
  return rows.map((r) => ({
    ...r,
    display_name: (byId.get(r.user_id)?.display_name as string) ?? "GM",
    avatar_url: (byId.get(r.user_id)?.avatar_url as string | null) ?? null,
  }));
}
