"use client";

function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import ChallengeStandings from "@/components/ChallengeStandings";
import { useAuth } from "@/lib/AuthContext";
import { currentChallenge, previousChallenge, timeLeft } from "@/lib/challenge";
import { fetchChallengeStandings, type ChallengeStandingRow } from "@/lib/gameRecords";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { generateSyntheticChallengeEntries } from "@/lib/syntheticPlayers";

// Standings are live: everyone can see where they stand and keep trying.
const REFRESH_MS = 20_000;

type Tab = "this" | "last";

/**
 * The weekly challenge card on the home page: this week's game type, time
 * left, a play button (sign-in required), and live standings. "Last week"
 * shows the final standings of the week that just closed.
 */
export default function WeeklyChallenge() {
  const { enabled, loading, user, signInWithGoogle } = useAuth();
  const [tab, setTab] = useState<Tab>("this");
  const [rows, setRows] = useState<ChallengeStandingRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [expanded, setExpanded] = useState(false);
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
          // Fill with synthetics if fewer than 5 real entries
          const TARGET = 5;
          let final = result.rows;
          if (final.length < TARGET) {
            const synthetics = generateSyntheticChallengeEntries(shownWeek.week, 8) as unknown as ChallengeStandingRow[];
            const merged = [...final, ...synthetics];
            // Sort: wins first, then team_rating desc
            merged.sort((a, b) => {
              if (a.user_won !== b.user_won) return a.user_won ? -1 : 1;
              return b.team_rating - a.team_rating;
            });
            const ids = new Set<string>();
            final = [];
            for (const e of merged) {
              if (ids.has(e.user_id)) continue;
              ids.add(e.user_id);
              final.push(e);
              if (final.length >= TARGET) break;
            }
          }
          setRows(final);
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
    <section className="w-full rounded-2xl border border-amber-500/40 bg-gradient-to-b from-amber-500/10 to-transparent p-5 text-left">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-widest text-amber-400">Weekly Challenge</h2>
          <p className="mt-1 text-xl font-extrabold text-white">{thisWeek.categoryName}</p>
          <p className="text-xs text-neutral-500">
            Same draft for everyone &middot; stars only &middot; best try counts &middot; {timeLeft(thisWeek.endsAt, now)}
          </p>
        </div>
        {loading ? null : user ? (
          <Link
            href={`/draft?challenge=${thisWeek.week}`}
            className="shrink-0 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-black transition hover:bg-amber-400 active:scale-[0.98]"
          >
            {mine ? "Try again" : "Play"}
          </Link>
        ) : (
          <button
            onClick={() => void signInWithGoogle()}
            className="shrink-0 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-black transition hover:bg-amber-400 active:scale-[0.98]"
          >
            Sign in to play
          </button>
        )}
      </div>

      {mine && tab === "this" && (
        <p className="mt-3 text-sm text-neutral-300">
          You&rsquo;re <span className="font-bold text-amber-400">{ordinal(myRank!)}</span> &middot; best{" "}
          {mine.user_won ? "win" : "loss"} {mine.series_result}, team {mine.team_rating.toFixed(1)}
          {mine.cpu_rating != null && <> vs CPU {Number(mine.cpu_rating).toFixed(1)}</>}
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
        <>
          <div className="mt-3 mb-2 flex gap-1 text-xs font-semibold">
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
          {tab === "this" && shownWeek.week === "2026-W46" && (
            <div className="mb-3 rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-3 text-center text-xs text-neutral-400">
              <p>Standings were reset mid-week due to a pool fix — everyone who played was awarded coins.</p>
              <p className="mt-1 font-semibold text-amber-400/70">Same pool for everyone now. Play again to get back on the board!</p>
            </div>
          )}

          <p className="mb-2 text-[11px] text-neutral-600">
            {tab === "this" ? "Live standings" : "Final standings"} &middot; ranked by series result, then team rating, then fewest tries
            &middot; top 5 earn coins
          </p>

          {failed ? (
            <p className="text-xs text-neutral-600">Standings are unavailable right now.</p>
          ) : rows === null ? (
            <div className="flex flex-col gap-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-11 animate-pulse rounded-xl bg-neutral-900/70" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <p className="rounded-xl border border-neutral-800 bg-neutral-900/40 px-4 py-5 text-center text-xs text-neutral-500">
              {tab === "this" ? "No entries yet. Be the first on the board." : "Nobody played last week's challenge."}
            </p>
          ) : (
            <ChallengeStandings rows={rows} meId={user?.id ?? null} limit={5} />
          )}
        </>
      )}
    </section>
  );
}
