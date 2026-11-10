"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import { supabase } from "@/lib/supabase";
import { categoryName } from "@/lib/stats";

interface RosterSlot {
  player_id: number;
  player_name: string;
  rating: number;
  position: string;
}

interface RecentGame {
  id: string;
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  category: string;
  user_avg_rating: number;
  series_result: string;
  user_won: boolean;
  played_at: string;
  roster: RosterSlot[];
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

export default function ActivityFeed() {
  const [games, setGames] = useState<RecentGame[]>([]);
  const [bestToday, setBestToday] = useState<RecentGame | null>(null);
  const [showRoster, setShowRoster] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;

    (async () => {
      // Fetch recent games from the last 24 hours, joined with profiles
      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { data } = await supabase
        .from("games")
        .select("id, user_id, category, user_avg_rating, series_result, user_won, played_at, user_roster, profiles!inner(display_name, avatar_url)")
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
          user_avg_rating: Number(r.user_avg_rating ?? 0),
          series_result: r.series_result as string,
          user_won: Boolean(r.user_won),
          played_at: r.played_at as string,
          roster: ((r.user_roster as unknown[]) ?? []).map((s: unknown) => {
            const slot = s as Record<string, unknown> | null;
            return {
              player_id: Number(slot?.player_id ?? 0),
              player_name: (slot?.name as string) ?? "Unknown",
              rating: Number(slot?.rating ?? 0),
              position: (slot?.position_assigned as string) ?? "",
            };
          }).filter((s) => s.player_id > 0),
        };
      });

      setGames(parsed.slice(0, 5));

      // Best team today: highest user_avg_rating where user_won
      const todayWins = parsed.filter((g) => g.user_won && g.user_avg_rating > 0);
      if (todayWins.length > 0) {
        setBestToday(todayWins.reduce((best, g) => (g.user_avg_rating > best.user_avg_rating ? g : best)));
      }
    })();

    return () => { cancelled = true; };
  }, []);

  if (games.length === 0) return null;

  // Only show the activity list when there's enough activity to look lively
  const uniquePlayers = new Set(games.map((g) => g.user_id)).size;
  const showActivityList = uniquePlayers >= 3 && games.length >= 5;

  return (
    <div className="w-full space-y-3">
      {/* Best of the Day */}
      {bestToday && (
        <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-3">
          <button onClick={() => setShowRoster(!showRoster)} className="w-full text-left">
            <p className="text-[10px] font-bold uppercase tracking-widest text-amber-500/60">Best Team Today</p>
            <div className="mt-1.5 flex items-center gap-2.5">
              <Avatar name={bestToday.display_name} url={bestToday.avatar_url} size={28} />
              <div className="min-w-0 flex-1">
                <span className="text-sm font-bold text-white">
                  {bestToday.display_name}
                </span>
                <span className="ml-1.5 text-xs text-neutral-500">
                  {categoryName(bestToday.category)}
                </span>
              </div>
              <div className="text-right">
                <span className="font-mono text-lg font-extrabold text-amber-400">{bestToday.user_avg_rating.toFixed(1)}</span>
                <p className="text-[10px] text-neutral-500">{bestToday.series_result}</p>
              </div>
            </div>
          </button>
          {showRoster && bestToday.roster.length > 0 && (
            <div className="mt-2 space-y-1 border-t border-amber-500/10 pt-2">
              {bestToday.roster.map((p) => (
                <div key={p.player_id} className="flex items-center justify-between text-xs">
                  <span className="text-neutral-300">{p.player_name} <span className="text-neutral-600">{p.position}</span></span>
                  <span className="font-mono font-bold text-amber-400">{p.rating}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Recent Activity — only shown when there's enough to look lively */}
      {showActivityList && <div className="rounded-xl border border-neutral-800 bg-neutral-900/60 px-4 py-3">
        <p className="text-[10px] font-bold uppercase tracking-widest text-neutral-500">Recent Activity</p>
        <div className="mt-2 space-y-2">
          {games.map((g) => (
            <div key={g.id} className="flex items-center gap-2.5">
              <Avatar name={g.display_name} url={g.avatar_url} size={24} />
              <div className="min-w-0 flex-1 text-xs">
                <Link href={`/profile/${g.user_id}`} className="font-bold text-neutral-200 hover:text-amber-400">
                  {g.display_name}
                </Link>
                <span className="text-neutral-500">
                  {g.user_won ? " won " : " lost "}
                  {g.series_result} in {categoryName(g.category)}
                </span>
              </div>
              <span className="whitespace-nowrap text-[10px] text-neutral-600">{timeAgo(g.played_at)}</span>
            </div>
          ))}
        </div>
      </div>}
    </div>
  );
}
