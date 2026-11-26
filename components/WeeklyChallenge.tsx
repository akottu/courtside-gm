"use client";

function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

import { PoolLabel } from "@/components/TeamBadge";
import Icon from "@/components/Icon";
import { btnOutline, btnPrimary } from "@/components/ui";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import ChallengeStandings from "@/components/ChallengeStandings";
import { useAuth } from "@/lib/AuthContext";
import { currentChallenge, previousChallenge, timeLeft } from "@/lib/challenge";
import { fetchChallengeStandings, type ChallengeStandingRow } from "@/lib/gameRecords";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

// Standings are live: everyone can see where they stand and keep trying.
const REFRESH_MS = 20_000;

type Tab = "this" | "last";

/**
 * The weekly challenge card on the home page: this week's game type, time
 * left, a play button (sign-in required), and live standings. "Last week"
 * shows the final standings of the week that just closed.
 */
export default function WeeklyChallenge({
  expanded: expandedProp,
  onToggle,
}: {
  /** When the home page lines this card up with the daily one, it owns the open state. */
  expanded?: boolean;
  onToggle?: () => void;
} = {}) {
  const { enabled, loading, user, signInWithGoogle } = useAuth();
  const [tab, setTab] = useState<Tab>("this");
  const [rows, setRows] = useState<ChallengeStandingRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [ownExpanded, setOwnExpanded] = useState(false);
  const expanded = expandedProp ?? ownExpanded;
  const toggle = onToggle ?? (() => setOwnExpanded((v) => !v));
  const [now, setNow] = useState(() => new Date());

  const thisWeek = useMemo(() => currentChallenge(now), [now]);
  const lastWeek = useMemo(() => previousChallenge(now), [now]);
  const shownWeek = tab === "this" ? thisWeek : lastWeek;

  // Ticks the countdown, and rolls the card over to the new week on Sunday.
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    let active = true;
    setRows(null);
    const load = () =>
      void fetchChallengeStandings(client, shownWeek.week).then((result) => {
        if (!active) return;
        if (result.ok) {
          setRows(result.rows);
          setFailed(false);
        } else setFailed(true);
      });
    load();
    // A closed week can't change, so only this week's standings poll.
    const t = tab === "this" ? setInterval(load, REFRESH_MS) : null;
    return () => {
      active = false;
      if (t) clearInterval(t);
    };
  }, [shownWeek.week, tab, user]);

  if (!enabled || !isSupabaseConfigured) return null;

  const myRank = user && rows ? rows.findIndex((r) => r.user_id === user.id) + 1 : 0;
  const mine = myRank > 0 && rows ? rows[myRank - 1] : null;

  return (
    <section
      aria-labelledby="weekly-h"
      className={`flex w-full flex-col gap-2.5 rounded-[18px] border border-[#3a2a0a] bg-[#140f05] p-5 text-left md:grid md:grid-rows-subgrid ${
        expanded ? "md:row-span-6" : "md:row-span-3"
      }`}
    >
      <div className="flex flex-wrap-reverse items-start justify-between gap-x-3 gap-y-1">
        <div className="min-w-0">
          <h2 id="weekly-h" className="text-xs font-bold uppercase tracking-[0.14em] text-amber-400">
            Weekly challenge
          </h2>
          <p className="mt-1.5 text-[22px] font-extrabold text-white">
            <PoolLabel id={thisWeek.category} name={thisWeek.categoryName} />
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 text-xs text-neutral-400">
          <Icon name="schedule" /> {timeLeft(thisWeek.endsAt, now)}
        </span>
      </div>
      {mine && tab === "this" ? (
        <p className="text-[15px] text-neutral-200">
          You&rsquo;re <span className="font-bold text-amber-400">{ordinal(myRank!)}</span> &middot; best{" "}
          {mine.user_won ? "win" : "loss"} {mine.series_result}, team {mine.team_rating.toFixed(1)}
          {mine.cpu_rating != null && <> vs CPU {Number(mine.cpu_rating).toFixed(1)}</>}
        </p>
      ) : (
        <p className="text-[15px] text-neutral-300">
          Same draft for everyone &middot; stars only &middot; your best try counts &middot; top 5 earn coins
        </p>
      )}
      <div className="mt-1 flex items-start gap-2">
        {loading ? null : user ? (
          <Link href={`/draft?challenge=${thisWeek.week}`} className={`${btnPrimary} min-h-[46px] flex-1`}>
            {mine ? "Try again" : "Play"}
          </Link>
        ) : (
          <button onClick={() => void signInWithGoogle()} className={`${btnPrimary} min-h-[46px] flex-1`}>
            Sign in to play
          </button>
        )}
        <button onClick={toggle} aria-expanded={expanded} className={`${btnOutline} min-h-[46px]`}>
          Standings <Icon name={expanded ? "keyboard_arrow_up" : "keyboard_arrow_down"} />
        </button>
      </div>

      {expanded && (
        <>
          <div className="mt-3 flex flex-wrap gap-1 text-xs font-semibold md:self-end">
            {(["this", "last"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`rounded-full px-3 py-1 transition ${
                  tab === t ? "bg-neutral-800 text-white" : "text-neutral-500 hover:text-neutral-300"
                }`}
              >
                {t === "this" ? "This week" : `Last week · ${lastWeek.categoryName}`}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-neutral-600 md:self-end">
            {tab === "this" ? "Live standings" : "Final standings"} &middot; ranked by series result, then team rating,
            then fewest tries &middot; top 5 earn coins
          </p>

          {failed ? (
            <p className="text-xs text-neutral-600 md:self-start">Standings are unavailable right now.</p>
          ) : rows === null ? (
            <div className="flex flex-col gap-1.5 md:self-start">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-[54px] animate-pulse rounded-xl bg-neutral-900/70" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <p className="rounded-xl border border-neutral-800 bg-neutral-900/40 px-4 py-5 text-center text-xs text-neutral-500 md:self-start">
              {tab === "this" ? "No entries yet. Be the first on the board." : "Nobody played last week's challenge."}
            </p>
          ) : (
            <div className="min-w-0 md:self-start">
              <ChallengeStandings rows={rows} meId={user?.id ?? null} limit={5} />
            </div>
          )}
        </>
      )}
    </section>
  );
}
