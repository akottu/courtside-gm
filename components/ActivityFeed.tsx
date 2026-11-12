"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import { useAuth } from "@/lib/AuthContext";
import { supabase } from "@/lib/supabase";
import { categoryName } from "@/lib/stats";

interface RecentGame {
  id: string;
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  category: string;
  series_result: string;
  user_won: boolean;
  mode: string;
  opponent_name: string | null;
  played_at: string;
}

/** A display-ready activity row — either a single CPU game or a merged PvP match. */
interface ActivityRow {
  id: string;
  // Winner info
  winnerId: string;
  winnerName: string;
  winnerAvatar: string | null;
  // Loser info (opponent)
  loserName: string;
  // Score from winner's perspective
  winnerScore: number;
  loserScore: number;
  category: string;
  isPvp: boolean;
  played_at: string;
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

/**
 * Recent activity feed — only shown to logged-in users.
 * PvP games are merged into one line (winner score loser).
 * CPU games show "player score CPU".
 */
export default function ActivityFeed() {
  const { user } = useAuth();
  const [rows, setRows] = useState<ActivityRow[]>([]);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!supabase || !user) return;
    let cancelled = false;

    void (async () => {
      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { data } = await supabase
        .from("games")
        .select("id, user_id, category, series_result, user_won, mode, opponent_name, played_at, profiles!inner(display_name, avatar_url)")
        .gte("played_at", oneDayAgo)
        .order("played_at", { ascending: false })
        .limit(50);

      if (cancelled || !data) return;

      const parsed: RecentGame[] = (data as unknown[]).map((row: unknown) => {
        const r = row as Record<string, unknown>;
        const profile = r.profiles as Record<string, unknown> | null;
        return {
          id: r.id as string,
          user_id: r.user_id as string,
          display_name: (profile?.display_name as string) ?? "GM",
          avatar_url: (profile?.avatar_url as string) ?? null,
          category: r.category as string,
          series_result: r.series_result as string,
          user_won: Boolean(r.user_won),
          mode: (r.mode as string) ?? "cpu",
          opponent_name: (r.opponent_name as string) ?? null,
          played_at: r.played_at as string,
        };
      });

      // Merge PvP pairs: for PvP games, only keep the winner's row.
      // This deduplicates because both players get a row for the same match.
      const merged: ActivityRow[] = [];
      const usedIds = new Set<string>();

      for (const g of parsed) {
        if (usedIds.has(g.id)) continue;
        const [w, l] = g.series_result.split("-").map(Number);
        const isPvp = g.mode !== "cpu" && Boolean(g.opponent_name);

        if (isPvp) {
          // For PvP, only show the winner's row to avoid duplicates
          if (!g.user_won) {
            // Check if the winner's row is already in the list or will appear
            // Skip this loser row — the winner's row covers the match
            continue;
          }
          usedIds.add(g.id);
          merged.push({
            id: g.id,
            winnerId: g.user_id,
            winnerName: g.display_name,
            winnerAvatar: g.avatar_url,
            loserName: g.opponent_name ?? "Opponent",
            winnerScore: w,
            loserScore: l,
            category: g.category,
            isPvp: true,
            played_at: g.played_at,
          });
        } else {
          // CPU game
          usedIds.add(g.id);
          const playerWins = g.user_won ? w : l;
          const cpuWins = g.user_won ? l : w;
          merged.push({
            id: g.id,
            winnerId: g.user_id,
            winnerName: g.display_name,
            winnerAvatar: g.avatar_url,
            loserName: "CPU",
            winnerScore: playerWins,
            loserScore: cpuWins,
            category: g.category,
            isPvp: false,
            played_at: g.played_at,
          });
        }
        if (merged.length >= 25) break;
      }

      setRows(merged);
    })();

    return () => { cancelled = true; };
  }, [user]);

  // Admin-only: only show to akottu for monitoring
  const isAdmin = user?.email === "akottu@gmail.com";
  if (!isAdmin || rows.length === 0) return null;

  const visible = expanded ? rows : rows.slice(0, 5);

  return (
    <div className="w-full rounded-xl border border-neutral-800 bg-neutral-900/60 px-4 py-3">
      <p className="text-[10px] font-bold uppercase tracking-widest text-neutral-500">Recent Activity</p>
      <div className="mt-2 space-y-2">
        {visible.map((r) => (
          <Link key={r.id} href={`/game/${r.id}`} className="flex items-center gap-2.5 rounded-lg px-1 -mx-1 transition hover:bg-neutral-800/50">
            <Avatar name={r.winnerName} url={r.winnerAvatar} size={24} />
            <div className="min-w-0 flex-1 text-xs">
              <span className="font-bold text-neutral-200">
                {r.winnerName}
              </span>
              <span className="font-semibold text-emerald-400">
                {" "}{r.winnerScore}-{r.loserScore}{" "}
              </span>
              <span className={r.isPvp ? "font-bold text-neutral-300" : "text-neutral-500"}>
                {r.loserName}
              </span>
              <span className="text-neutral-600"> · {categoryName(r.category)}</span>
            </div>
            <span className="whitespace-nowrap text-[10px] text-neutral-600">{timeAgo(r.played_at)}</span>
          </Link>
        ))}
      </div>
      {rows.length > 5 && (
        <button
          onClick={() => setExpanded(!expanded)}
          className="mt-2 w-full text-center text-[11px] font-semibold text-neutral-500 hover:text-neutral-300 transition"
        >
          {expanded ? "Show less ▲" : `Show all ${rows.length} ▼`}
        </button>
      )}
    </div>
  );
}
