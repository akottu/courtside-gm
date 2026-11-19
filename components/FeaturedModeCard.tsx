"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import { useAuth } from "@/lib/AuthContext";
import { supabase } from "@/lib/supabase";

/**
 * Rotating featured-mode leaderboard on the home page.
 * Cycles through playable modes (Gauntlet, Full GM, Blacktop, Mystery, Deficit)
 * and shows the top players for each mode by net wins.
 */

interface ModeInfo {
  id: string;
  name: string;
  emoji: string;
  color: string;
  href: string;
  tagline: string;
}

const MODES: ModeInfo[] = [
  { id: "gauntlet",   name: "Gauntlet",   emoji: "⚔️", color: "#ef4444", href: "/gauntlet",   tagline: "Climb 7 tiers" },
  { id: "full-gm",    name: "Full GM",    emoji: "🏢", color: "#3b82f6", href: "/full-gm",    tagline: "Build a franchise" },
  { id: "blacktop",   name: "Blacktop",   emoji: "🏀", color: "#f59e0b", href: "/blacktop",   tagline: "1v1 street ball" },
  { id: "mystery",    name: "Mystery",    emoji: "❓", color: "#a855f7", href: "/mystery",    tagline: "Draft blind" },
  { id: "deficit",    name: "Deficit",    emoji: "📉", color: "#22c55e", href: "/deficit",    tagline: "Beat the spread" },
];

interface ModeLeaderRow {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  wins: number;
  losses: number;
  net_wins: number;
}

export default function FeaturedModeCard() {
  const { user } = useAuth();
  const [modeIdx, setModeIdx] = useState(0);
  const [rows, setRows] = useState<ModeLeaderRow[] | null>(null);
  const [loading, setLoading] = useState(true);

  const mode = MODES[modeIdx];

  // Auto-rotate every 8 seconds
  useEffect(() => {
    const t = setInterval(() => {
      setModeIdx((i) => (i + 1) % MODES.length);
    }, 8000);
    return () => clearInterval(t);
  }, []);

  // Fetch leaderboard for current mode
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    setLoading(true);

    // Query games table: group by user, count wins/losses for this mode
    supabase
      .rpc("get_mode_leaderboard", { p_mode: mode.id, p_limit: 5 })
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          // Fallback: query games table directly
          void fetchFallback(mode.id).then((r) => {
            if (active) { setRows(r); setLoading(false); }
          });
          return;
        }
        setRows((data ?? []) as ModeLeaderRow[]);
        setLoading(false);
      });

    return () => { active = false; };
  }, [mode.id]);

  return (
    <section
      className="relative w-full overflow-hidden rounded-2xl border p-5 text-left"
      style={{
        borderColor: `${mode.color}40`,
        background: `linear-gradient(135deg, ${mode.color}08, transparent 60%)`,
      }}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-lg">{mode.emoji}</span>
            <span
              className="rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest"
              style={{ background: `${mode.color}20`, color: mode.color }}
            >
              Mode Spotlight
            </span>
          </div>
          <h2 className="mt-2 text-xl font-extrabold text-white">{mode.name}</h2>
          <p className="mt-0.5 text-sm font-medium" style={{ color: mode.color }}>
            {mode.tagline}
          </p>
        </div>
        <Link
          href={mode.href}
          className="shrink-0 rounded-xl px-4 py-2.5 text-sm font-bold text-white transition hover:brightness-125"
          style={{ background: `${mode.color}60` }}
        >
          Play
        </Link>
      </div>

      {/* Mode dots */}
      <div className="mt-3 flex items-center gap-1.5">
        {MODES.map((m, i) => (
          <button
            key={m.id}
            onClick={() => setModeIdx(i)}
            className="h-1.5 rounded-full transition-all"
            style={{
              width: i === modeIdx ? 16 : 6,
              background: i === modeIdx ? mode.color : "rgb(64 64 64)",
            }}
          />
        ))}
      </div>

      {/* Leaderboard */}
      <div className="mt-4 border-t border-neutral-800/50 pt-3">
        <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-neutral-500">
          Top Players
        </p>
        {loading ? (
          <div className="flex flex-col gap-1.5">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-9 animate-pulse rounded-lg bg-neutral-900/70" />
            ))}
          </div>
        ) : !rows || rows.length === 0 ? (
          <p className="py-4 text-center text-xs text-neutral-600">
            No games yet. Be the first on the board!
          </p>
        ) : (
          <ol className="flex flex-col gap-1">
            {rows.slice(0, 5).map((row, i) => {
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
                    <span className="shrink-0 font-mono text-[11px] text-neutral-500">
                      {row.wins}-{row.losses}
                    </span>
                    <span className={`w-8 shrink-0 text-right font-mono text-xs font-bold ${row.net_wins > 0 ? "text-amber-400" : row.net_wins === 0 ? "text-neutral-400" : "text-red-400"}`}>
                      {row.net_wins > 0 ? "+" : ""}{row.net_wins}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </section>
  );
}

/** Fallback: query games table directly if get_mode_leaderboard RPC doesn't exist yet. */
async function fetchFallback(modeId: string): Promise<ModeLeaderRow[]> {
  if (!supabase) return [];

  // Get recent games for this mode, then aggregate client-side
  const { data: games } = await supabase
    .from("games")
    .select("user_id, user_won, profiles!inner(display_name, avatar_url)")
    .eq("mode", modeId)
    .order("created_at", { ascending: false })
    .limit(500);

  if (!games || games.length === 0) return [];

  const byUser = new Map<string, ModeLeaderRow>();
  for (const g of games) {
    const uid = g.user_id as string;
    const profileData = g.profiles as unknown as { display_name: string; avatar_url: string | null };
    const rec = byUser.get(uid) ?? {
      user_id: uid,
      display_name: profileData?.display_name ?? "GM",
      avatar_url: profileData?.avatar_url ?? null,
      wins: 0,
      losses: 0,
      net_wins: 0,
    };
    if (g.user_won) rec.wins++;
    else rec.losses++;
    rec.net_wins = rec.wins - rec.losses;
    byUser.set(uid, rec);
  }

  return Array.from(byUser.values())
    .sort((a, b) => b.net_wins - a.net_wins || b.wins - a.wins)
    .slice(0, 5);
}
