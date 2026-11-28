"use client";

import Link from "next/link";
import { useEffect } from "react";
import Avatar from "@/components/Avatar";
import Icon from "@/components/Icon";
import { card } from "@/components/ui";
import { dailyTheme } from "@/lib/dailyThemes";
import { supabase } from "@/lib/supabase";
import { useCachedState } from "@/lib/useCachedState";

interface Gm {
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

/** Midnight Eastern starting the day `t` is in, as a UTC Date. */
function easternMidnight(t: Date): Date {
  const inEastern = new Date(t.toLocaleString("en-US", { timeZone: "America/New_York" }));
  const diffMs = t.getTime() - inEastern.getTime();
  inEastern.setHours(0, 0, 0, 0);
  return new Date(inEastern.getTime() + diffMs);
}

/**
 * Featured GM: yesterday's standout. Most wins yesterday (Eastern), then
 * the better record, then the best team built. Winning yesterday's Daily
 * Draft is called out. The same for everyone all day.
 */
export default function GmOfTheDay() {
  // Remembered per day: last visit's pick shows at once while today's loads.
  const [gm, setGm] = useCachedState<Gm | null>(`gotd:${easternMidnight(new Date()).toISOString().slice(0, 10)}`);

  useEffect(() => {
    if (!supabase) {
      setGm(null);
      return;
    }
    const db = supabase;
    let cancelled = false;
    void (async () => {
      const today = easternMidnight(new Date());
      const yesterday = easternMidnight(new Date(today.getTime() - 12 * 3600_000));
      const dailyId = dailyTheme(new Date(today.getTime() - 12 * 3600_000)).theme.id;
      const { data } = await db
        .from("games")
        .select("user_id, user_won, user_avg_rating, category, challenge_week")
        .gte("played_at", yesterday.toISOString())
        .lt("played_at", today.toISOString())
        .limit(10000);
      if (cancelled) return;
      const rows = data ?? [];
      const byUser = new Map<string, { wins: number; losses: number; best: number }>();
      let dailyTop: { userId: string; rating: number } | null = null;
      for (const g of rows) {
        const uid = g.user_id as string;
        const r = byUser.get(uid) ?? { wins: 0, losses: 0, best: 0 };
        if (g.user_won) r.wins++;
        else r.losses++;
        r.best = Math.max(r.best, Number(g.user_avg_rating) || 0);
        byUser.set(uid, r);
        if (g.user_won && !g.challenge_week && g.category === dailyId) {
          const rating = Number(g.user_avg_rating) || 0;
          if (!dailyTop || rating > dailyTop.rating) dailyTop = { userId: uid, rating };
        }
      }
      const ranked = Array.from(byUser.entries()).sort(
        ([, a], [, b]) =>
          b.wins - a.wins || b.wins / (b.wins + b.losses) - a.wins / (a.wins + a.losses) || b.best - a.best,
      );
      if (ranked.length === 0) {
        setGm(null);
        return;
      }
      const [userId, stats] = ranked[0];
      const { data: profile } = await db
        .from("profiles")
        .select("display_name, avatar_url, gm_title, streak_count")
        .eq("id", userId)
        .maybeSingle();
      if (cancelled) return;
      setGm({
        userId,
        name: (profile?.display_name as string) ?? "GM",
        avatarUrl: (profile?.avatar_url as string | null) ?? null,
        title: (profile?.gm_title as string | null) ?? null,
        streak: Number(profile?.streak_count ?? 0),
        ...stats,
        wonDaily: dailyTop?.userId === userId,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [setGm]);

  if (gm === undefined) return <div className={`${card} min-h-[148px] animate-pulse`} />;

  return (
    <section aria-labelledby="gotd-h" className={`${card} flex min-w-0 flex-col gap-3 p-4 sm:p-5`}>
      <div className="flex items-center justify-between gap-2">
        <h2 id="gotd-h" className="text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">
          Featured GM
        </h2>
        <span className="text-xs text-neutral-500">yesterday&rsquo;s standout</span>
      </div>
      {gm === null ? (
        <p className="text-sm text-neutral-400">Nobody played yesterday. Win a few today and it could be you.</p>
      ) : (
        <>
          <div className="flex min-w-0 items-center gap-3.5">
            <Avatar name={gm.name} url={gm.avatarUrl} size={56} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xl font-extrabold text-white">{gm.name}</p>
              {gm.title && (
                <p className="truncate text-xs font-bold uppercase tracking-wide text-neutral-500">{gm.title}</p>
              )}
            </div>
            <span className="text-right">
              <span className="block font-mono text-3xl font-extrabold text-amber-400">
                {gm.wins}-{gm.losses}
              </span>
              <span className="text-[11px] text-neutral-500">yesterday</span>
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <span className="rounded-full border border-neutral-700 px-2 py-0.5 text-[11px] text-neutral-300">
              Best team {gm.best.toFixed(1)}
            </span>
            {gm.wonDaily && (
              <span className="rounded-full border border-emerald-800 px-2 py-0.5 text-[11px] text-emerald-300">
                Won the Daily Draft
              </span>
            )}
            {gm.streak > 1 && (
              <span className="rounded-full border border-amber-800/60 px-2 py-0.5 text-[11px] text-amber-300">
                <Icon name="local_fire_department" /> {gm.streak}-day streak
              </span>
            )}
          </div>
          <Link
            href={`/profile/${gm.userId}`}
            className="mt-auto inline-flex min-h-11 items-center justify-between gap-2 rounded-xl border border-neutral-700 px-3.5 text-sm font-semibold text-neutral-200 transition hover:border-neutral-500 hover:text-white"
          >
            See their profile <Icon name="arrow_forward" />
          </Link>
        </>
      )}
    </section>
  );
}
