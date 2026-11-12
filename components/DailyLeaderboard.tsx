"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import { useAuth } from "@/lib/AuthContext";
import { dailyTheme } from "@/lib/dailyThemes";
import { supabase } from "@/lib/supabase";
import { COINS } from "@/lib/coins";

interface LeaderboardEntry {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  gmTitle: string | null;
  avgRating: number;
  seriesResult: string;
  userWon: boolean;
  gameId: string;
}

const REWARDS = [COINS.DAILY_1ST, COINS.DAILY_2ND, COINS.DAILY_3RD] as const;

/** Format series result from player's perspective. */
function formatResult(result: string, won: boolean): string {
  const [hi, lo] = result.split("-");
  return won ? `W ${hi}-${lo}` : `L ${lo}-${hi}`;
}

/**
 * Top 3 daily draft leaderboard — ranked by team rating (wins only).
 * Structured to match the weekly challenge standings.
 */
export default function DailyLeaderboard() {
  const { user } = useAuth();
  const { theme, dateLabel } = useMemo(() => dailyTheme(), []);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;

    void (async () => {
      // Today's midnight Eastern → UTC
      const now = new Date();
      const inEastern = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" }));
      const diffMs = now.getTime() - inEastern.getTime();
      inEastern.setHours(0, 0, 0, 0);
      const todayStart = new Date(inEastern.getTime() + diffMs);

      const { data } = await supabase
        .from("games")
        .select("id, user_id, user_avg_rating, series_result, user_won, profiles!inner(display_name, avatar_url, gm_title)")
        .eq("category", theme.id)
        .eq("user_won", true)
        .is("challenge_week", null)
        .gte("played_at", todayStart.toISOString())
        .order("user_avg_rating", { ascending: false })
        .limit(30);

      if (cancelled || !data) return;

      // Deduplicate — keep each user's best game only
      const seen = new Set<string>();
      const top: LeaderboardEntry[] = [];
      for (const row of data as unknown[]) {
        const r = row as Record<string, unknown>;
        const uid = r.user_id as string;
        if (seen.has(uid)) continue;
        seen.add(uid);
        const profile = r.profiles as Record<string, unknown> | null;
        top.push({
          userId: uid,
          displayName: (profile?.display_name as string) ?? "GM",
          avatarUrl: (profile?.avatar_url as string) ?? null,
          gmTitle: (profile?.gm_title as string) ?? null,
          avgRating: r.user_avg_rating as number,
          seriesResult: r.series_result as string,
          userWon: Boolean(r.user_won),
          gameId: r.id as string,
        });
        if (top.length >= 3) break;
      }

      setEntries(top);
    })();

    return () => { cancelled = true; };
  }, [dateLabel, theme.id]);

  if (!user) return null;

  const myIndex = entries.findIndex((e) => e.userId === user.id);

  return (
    <section className="w-full rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5 text-left">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold uppercase tracking-widest text-neutral-400">
          Today&rsquo;s Leaderboard
        </h2>
        <span className="text-[10px] text-neutral-600">resets midnight ET</span>
      </div>
      <p className="mt-1 text-xs text-neutral-500">
        Best team rating in {theme.name} today &middot; wins only
      </p>

      {myIndex >= 0 && (
        <p className="mt-2 text-sm text-neutral-300">
          You&rsquo;re <span className="font-bold text-amber-400">
            {myIndex === 0 ? "1st" : myIndex === 1 ? "2nd" : "3rd"}
          </span> &middot; team {entries[myIndex].avgRating.toFixed(1)}
          {myIndex < 3 && (
            <span className="ml-1.5 text-amber-500/70 font-semibold">+{REWARDS[myIndex]} coins</span>
          )}
        </p>
      )}

      <button
        onClick={() => setExpanded(!expanded)}
        className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-neutral-800/50 px-3 py-1.5 text-[11px] font-semibold text-neutral-400 transition hover:text-neutral-300"
      >
        {expanded ? "Hide standings" : "View standings"}
        <span className="text-[10px]">{expanded ? "▲" : "▼"}</span>
      </button>

      {expanded && (
        <div className="mt-3">
          {entries.length === 0 ? (
            <p className="rounded-xl border border-neutral-800 bg-neutral-900/40 px-4 py-5 text-center text-xs text-neutral-500">
              No wins yet today. Be the first on the board.
            </p>
          ) : (
            <>
              <p className="mb-2 text-[11px] text-neutral-600">
                Ranked by team rating &middot; top 3 earn coins at midnight
              </p>
              <ol className="flex flex-col gap-1.5">
                {entries.map((e, i) => {
                  const isMe = e.userId === user.id;
                  return (
                    <li
                      key={e.gameId}
                      className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${
                        isMe ? "border-amber-500/50 bg-amber-500/5" : "border-neutral-800 bg-neutral-900/40"
                      }`}
                    >
                      <span className="w-5 shrink-0 text-center font-mono text-xs font-bold text-neutral-500">
                        {i + 1}
                      </span>
                      <Avatar name={e.displayName} url={e.avatarUrl} size={26} />
                      <Link
                        href={`/profile/${e.userId}`}
                        className="flex min-w-0 flex-1 cursor-pointer flex-col text-left underline-offset-2 transition hover:underline"
                      >
                        <span className="flex items-center gap-1.5">
                          <span className="text-sm font-semibold text-white hover:text-amber-300">
                            {e.displayName}
                          </span>
                          {isMe && <span className="text-[10px] font-bold uppercase text-amber-400">you</span>}
                        </span>
                        {e.gmTitle && (
                          <span className="text-[10px] font-bold uppercase tracking-wide text-neutral-500">
                            {e.gmTitle}
                          </span>
                        )}
                      </Link>
                      <span
                        className={`w-14 shrink-0 text-right font-mono text-xs font-bold ${
                          e.userWon ? "text-emerald-400" : "text-red-400"
                        }`}
                      >
                        {formatResult(e.seriesResult, e.userWon)}
                      </span>
                      <span className="flex w-14 shrink-0 flex-col items-end leading-tight">
                        <span className="font-mono text-sm font-bold text-amber-400">
                          {e.avgRating.toFixed(1)}
                        </span>
                        <span className="font-mono text-[10px] text-amber-500/60">
                          +{REWARDS[i]}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ol>
            </>
          )}
        </div>
      )}
    </section>
  );
}
