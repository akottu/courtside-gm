"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Icon from "@/components/Icon";
import { PoolLabel } from "@/components/TeamBadge";
import { btnOutline, playCard } from "@/components/ui";
import { modeInfo } from "@/components/home/modeInfo";
import { useAuth } from "@/lib/AuthContext";
import { DIFFICULTY_LABELS } from "@/lib/cpu";
import { loadLastSetup, loadRecentSetups, sameSetup, setupHref, soloModeOf, type LastSetup } from "@/lib/lastSetup";
import { isValidPoolId } from "@/lib/pools";
import { supabase } from "@/lib/supabase";

/** Runs that pick their own pools and CPUs each round. */
const RUNS = new Set(["gauntlet", "playoff-run", "career"]);

type Setup = Omit<LastSetup, "at">;

/** One tap back into a set-up you played lately. */
function RecentChip({ s }: { s: Setup }) {
  const info = modeInfo(s.mode);
  return (
    <Link
      href={setupHref(s)}
      className="flex min-h-14 min-w-0 items-center gap-2.5 rounded-xl border border-amber-900/60 bg-black/20 px-3 py-2 transition hover:border-amber-600"
    >
      <Icon name={info.icon} className="shrink-0 text-lg" style={{ color: info.color }} />
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold text-neutral-100">{info.name}</span>
        <span className="block truncate text-xs text-neutral-400">
          {RUNS.has(s.mode) ? "Picks its own pools" : s.category ? <PoolLabel id={s.category} /> : "Random pool"}
        </span>
      </span>
    </Link>
  );
}

/**
 * The home page's one big Play button. It repeats the last game you
 * finished (in this browser, or your last saved game); a first-timer gets a
 * Standard draft on a random pool against a Starter CPU.
 */
export default function PlayCard() {
  const { user, signInWithGoogle } = useAuth();
  const [setup, setSetup] = useState<Omit<LastSetup, "at"> | null>(null);
  const [first, setFirst] = useState(false);
  const [recent, setRecent] = useState<Setup[]>([]);

  useEffect(() => {
    const saved = loadLastSetup();
    const local = loadRecentSetups();
    if (saved) setSetup(saved);
    if (local.length > 1 || (saved && !user)) {
      setRecent(local);
      return;
    }
    if (!user || !supabase) {
      if (!saved) setFirst(true);
      return;
    }
    // Nothing (or one game) saved in this browser: fall back to your last saved games.
    let cancelled = false;
    void supabase
      .from("games")
      .select("mode, category")
      .eq("user_id", user.id)
      .is("challenge_week", null)
      .order("played_at", { ascending: false })
      .limit(30)
      .then(({ data }) => {
        if (cancelled) return;
        const fromGames: Setup[] = [];
        for (const g of data ?? []) {
          const category = typeof g.category === "string" && isValidPoolId(g.category) ? g.category : null;
          const one: Setup = { mode: soloModeOf(g.mode as string), category, difficulty: "starter" };
          if (!fromGames.some((r) => sameSetup(r, one))) fromGames.push(one);
        }
        if (!saved) {
          if (fromGames.length === 0) setFirst(true);
          else setSetup(fromGames[0]);
        }
        setRecent(local.length > 1 ? local : fromGames);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const s = setup ?? { mode: "standard", category: null, difficulty: "starter" as const };
  const info = modeInfo(s.mode);
  const run = RUNS.has(s.mode);
  const ready = setup !== null || first;
  // Recent set-ups other than the one the big button plays.
  const others = recent.filter((r) => !sameSetup(r, s)).slice(0, 4);

  return (
    <section
      aria-labelledby="play-h"
      className={`${playCard} flex h-full w-full min-w-0 flex-col gap-4 p-5 sm:gap-[18px] sm:p-[26px]`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-400">
            {first ? "Your first draft" : "Play again"}
          </p>
          <h2
            id="play-h"
            className="mt-2 flex items-center gap-2.5 text-[26px] font-extrabold tracking-tight text-white sm:text-[30px]"
          >
            <Icon name={info.icon} style={{ color: info.color }} />
            {info.name}
          </h2>
          <p className="mt-1.5 flex min-w-0 flex-wrap items-center gap-x-1.5 text-[15px] text-neutral-300">
            {run ? (
              <span>Picks up where you left off</span>
            ) : (
              <>
                {s.category ? <PoolLabel id={s.category} /> : <span>Random pool</span>}
                <span>· vs CPU · {DIFFICULTY_LABELS[s.difficulty] ?? "Starter"}</span>
              </>
            )}
          </p>
        </div>
        {!first && setup && (
          <span className="hidden shrink-0 rounded-full border border-neutral-700 px-2.5 py-1 text-xs text-neutral-400 sm:inline">
            Your last setup
          </span>
        )}
      </div>
      <Link
        href={ready ? setupHref(s) : "#"}
        aria-disabled={!ready}
        className="flex min-h-16 items-center justify-center gap-2.5 rounded-2xl bg-amber-500 text-[22px] font-extrabold text-neutral-950 transition hover:bg-amber-400 active:scale-[0.99]"
      >
        <Icon name="play_arrow" /> Play
      </Link>
      {others.length > 0 && (
        <div className="flex min-w-0 flex-col gap-2">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-neutral-500">Recent</p>
          <div className="grid min-w-0 grid-cols-2 gap-2">
            {others.map((r) => (
              <RecentChip key={`${r.mode}-${r.category}-${r.difficulty}`} s={r} />
            ))}
          </div>
        </div>
      )}
      <div className="mt-auto flex flex-wrap gap-2">
        {user ? (
          <>
            <Link href="/play/cpu" className={btnOutline}>
              <Icon name="smart_toy" /> Practice vs CPU
            </Link>
            <Link href="/play/friends" className={btnOutline}>
              <Icon name="tune" /> Custom game
              <span className="font-normal text-neutral-400">&middot; friends or online</span>
            </Link>
          </>
        ) : (
          <>
            <Link href="/play/cpu" className={btnOutline}>
              <Icon name="tune" /> Pick a pool or CPU
            </Link>
            <button onClick={() => void signInWithGoogle()} className={btnOutline}>
              <Icon name="login" /> Sign in to play a friend
            </button>
          </>
        )}
      </div>
      {!user && (
        <p className="text-sm text-neutral-300">
          No sign-in needed. Sign in to save games, earn coins and play people.
        </p>
      )}
    </section>
  );
}
