"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import { useAuth } from "@/lib/AuthContext";
import { dailyTheme } from "@/lib/dailyThemes";
import { supabase } from "@/lib/supabase";
import { COINS } from "@/lib/coins";
import { generateSyntheticEntries, type SyntheticEntry } from "@/lib/syntheticPlayers";

function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

interface LeaderboardEntry {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  gmTitle: string | null;
  avgRating: number;
  seriesResult: string;
  userWon: boolean;
  gameId: string;
  synthetic?: boolean;
}

const REWARDS = [COINS.DAILY_1ST, COINS.DAILY_2ND, COINS.DAILY_3RD] as const;

function formatResult(result: string, won: boolean): string {
  const [hi, lo] = result.split("-");
  return won ? `W ${hi}-${lo}` : `L ${lo}-${hi}`;
}

/**
 * The daily themed draft card on the home page with integrated leaderboard.
 * Mirrors the WeeklyChallenge card structure.
 */
export default function DailyThemeCard() {
  const router = useRouter();
  const { user } = useAuth();
  const { theme, dateLabel, pool } = useMemo(() => dailyTheme(), []);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;

    void (async () => {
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
        if (top.length >= 5) break;
      }

      // Fill remaining slots with synthetic entries so standings never look empty.
      const TARGET = 5;
      console.log(`[daily] ${top.length} real entries, filling to ${TARGET}`);
      if (top.length < TARGET) {
        const synthetics = generateSyntheticEntries(dateLabel, 8) as LeaderboardEntry[];
        // Merge real + synthetic, sort by rating, take top TARGET
        const merged = [...top, ...synthetics].sort((a, b) => b.avgRating - a.avgRating);
        // Deduplicate (shouldn't collide, but safe)
        const finalList: LeaderboardEntry[] = [];
        const ids = new Set<string>();
        for (const e of merged) {
          if (ids.has(e.userId)) continue;
          ids.add(e.userId);
          finalList.push(e);
          if (finalList.length >= TARGET) break;
        }
        setEntries(finalList);
      } else {
        setEntries(top);
      }
    })();

    return () => { cancelled = true; };
  }, [dateLabel, theme.id]);

  const myRank = user && entries.length > 0 ? entries.findIndex((e) => e.userId === user.id) + 1 : 0;
  const mine = myRank > 0 ? entries[myRank - 1] : null;

  return (
    <section className="w-full rounded-2xl border border-neutral-700 bg-gradient-to-b from-neutral-800/60 to-transparent p-5 text-left">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold uppercase tracking-widest text-neutral-400">
            Daily Draft
          </h2>
          <p className="mt-1 text-xl font-extrabold text-white">
            <span className="mr-2">{theme.emoji}</span>
            {theme.name}
          </p>
          <p className="text-xs text-neutral-500">
            {theme.description}
          </p>
          <p className="mt-1 text-[11px] text-neutral-600">
            {pool.length} players in today&rsquo;s pool &middot; resets at midnight ET
          </p>
        </div>
        <Link
          href={`/draft?daily=${dateLabel}`}
          className="shrink-0 rounded-xl border border-neutral-600 bg-neutral-800 px-4 py-2.5 text-sm font-bold text-neutral-200 transition hover:border-amber-500 hover:text-amber-300 active:scale-[0.98]"
        >
          {mine ? "Try again" : "Play"}
        </Link>
      </div>

      {mine && (
        <p className="mt-3 text-sm text-neutral-300">
          You&rsquo;re <span className="font-bold text-amber-400">{ordinal(myRank)}</span> &middot; team{" "}
          {mine.avgRating.toFixed(1)}
          {myRank <= 3 && (
            <span className="ml-1.5 font-semibold text-amber-500/70">+{REWARDS[myRank - 1]} coins</span>
          )}
        </p>
      )}

      {/* Collapsible leaderboard */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-neutral-800/50 px-3 py-1.5 text-[11px] font-semibold text-neutral-400 transition hover:text-neutral-300"
      >
        {expanded ? "Hide standings" : "View standings"}
        <span className="text-[10px]">{expanded ? "▲" : "▼"}</span>
      </button>

      {expanded && (
        <div className="mt-3">
          <p className="mb-2 text-[11px] text-neutral-600">
            Ranked by team rating &middot; wins only &middot; top 3 earn coins at midnight
          </p>

          {entries.length === 0 ? (
            <p className="rounded-xl border border-neutral-800 bg-neutral-900/40 px-4 py-5 text-center text-xs text-neutral-500">
              Loading standings&hellip;
            </p>
          ) : (
            <ol className="flex flex-col gap-1.5">
              {entries.map((e, i) => {
                const isMe = user?.id === e.userId;
                return (
                  <li
                    key={e.gameId}
                    onClick={(ev) => {
                      if (e.synthetic) return;
                      if ((ev.target as HTMLElement).closest("a")) return;
                      router.push(`/game/${e.gameId}`);
                    }}
                    className={`flex items-center gap-3 rounded-xl border px-3 py-2 transition ${
                      isMe ? "border-amber-500/50 bg-amber-500/5 cursor-pointer hover:border-amber-500/40" : "border-neutral-800 bg-neutral-900/40"
                    } ${!e.synthetic && !isMe ? "cursor-pointer hover:border-amber-500/40" : ""}`}
                  >
                    <span className="w-5 shrink-0 text-center font-mono text-xs font-bold text-neutral-500">
                      {i + 1}
                    </span>
                    <Avatar name={e.displayName} url={e.avatarUrl} size={26} />
                    {e.synthetic ? (
                      <div className="flex min-w-0 flex-1 flex-col text-left">
                        <span className="text-sm font-semibold text-white">{e.displayName}</span>
                        {e.gmTitle && (
                          <span className="text-[10px] font-bold uppercase tracking-wide text-neutral-500">
                            {e.gmTitle}
                          </span>
                        )}
                      </div>
                    ) : (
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
                    )}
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
          )}
        </div>
      )}
    </section>
  );
}
