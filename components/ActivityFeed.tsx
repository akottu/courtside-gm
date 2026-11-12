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
 * Shows the last 5 games across all players from the past 24 hours.
 */
export default function ActivityFeed() {
  const { user } = useAuth();
  const [games, setGames] = useState<RecentGame[]>([]);

  useEffect(() => {
    if (!supabase || !user) return;
    let cancelled = false;

    void (async () => {
      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { data } = await supabase
        .from("games")
        .select("id, user_id, category, series_result, user_won, played_at, profiles!inner(display_name, avatar_url)")
        .gte("played_at", oneDayAgo)
        .order("played_at", { ascending: false })
        .limit(10);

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
          played_at: r.played_at as string,
        };
      });

      setGames(parsed.slice(0, 5));
    })();

    return () => { cancelled = true; };
  }, [user]);

  // Admin-only: only show to akottu for monitoring
  const isAdmin = user?.email === "akottu@gmail.com";
  if (!isAdmin || games.length === 0) return null;

  return (
    <div className="w-full rounded-xl border border-neutral-800 bg-neutral-900/60 px-4 py-3">
      <p className="text-[10px] font-bold uppercase tracking-widest text-neutral-500">Recent Activity</p>
      <div className="mt-2 space-y-2">
        {games.map((g) => {
          // Parse series_result like "4-1" into player wins vs opponent wins
          const [w, l] = (g.series_result ?? "").split("-").map(Number);
          const playerWins = g.user_won ? w : l;
          const cpuWins = g.user_won ? l : w;
          return (
            <div key={g.id} className="flex items-center gap-2.5">
              <Avatar name={g.display_name} url={g.avatar_url} size={24} />
              <div className="min-w-0 flex-1 text-xs">
                <Link href={`/profile/${g.user_id}`} className="font-bold text-neutral-200 hover:text-amber-400">
                  {g.display_name}
                </Link>
                <span className={g.user_won ? "font-semibold text-emerald-400" : "font-semibold text-red-400"}>
                  {" "}{playerWins}-{cpuWins}{" "}
                </span>
                <span className="text-neutral-500">
                  CPU · {categoryName(g.category)}
                </span>
              </div>
              <span className="whitespace-nowrap text-[10px] text-neutral-600">{timeAgo(g.played_at)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
