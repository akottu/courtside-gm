"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Icon from "@/components/Icon";
import { PoolLabel } from "@/components/TeamBadge";
import { btnOutline, playCard } from "@/components/ui";
import { modeInfo } from "@/components/home/modeInfo";
import { useAuth } from "@/lib/AuthContext";
import { DIFFICULTY_LABELS } from "@/lib/cpu";
import { loadLastSetup, setupHref, soloModeOf, type LastSetup } from "@/lib/lastSetup";
import { isValidPoolId } from "@/lib/pools";
import { supabase } from "@/lib/supabase";

/** Runs that pick their own pools and CPUs each round. */
const RUNS = new Set(["gauntlet", "playoff-run", "career"]);

/**
 * The home page's one big Play button. It repeats the last game you
 * finished (in this browser, or your last saved game); a first-timer gets a
 * Standard draft on a random pool against a Starter CPU.
 */
export default function PlayCard() {
  const { user, signInWithGoogle } = useAuth();
  const [setup, setSetup] = useState<Omit<LastSetup, "at"> | null>(null);
  const [first, setFirst] = useState(false);

  useEffect(() => {
    const saved = loadLastSetup();
    if (saved) {
      setSetup(saved);
      return;
    }
    if (!user || !supabase) {
      setFirst(true);
      return;
    }
    let cancelled = false;
    void supabase
      .from("games")
      .select("mode, category, challenge_week")
      .eq("user_id", user.id)
      .is("challenge_week", null)
      .order("played_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return;
        if (!data) {
          setFirst(true);
          return;
        }
        const category = typeof data.category === "string" && isValidPoolId(data.category) ? data.category : null;
        setSetup({ mode: soloModeOf(data.mode as string), category, difficulty: "starter" });
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const s = setup ?? { mode: "standard", category: null, difficulty: "starter" as const };
  const info = modeInfo(s.mode);
  const run = RUNS.has(s.mode);
  const ready = setup !== null || first;

  return (
    <section
      aria-labelledby="play-h"
      className={`${playCard} flex min-w-0 flex-col gap-4 p-5 sm:gap-[18px] sm:p-[26px]`}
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
      <div className="flex flex-wrap gap-2">
        {user ? (
          <>
            <Link href="/play/friends?opponent=cpu" className={btnOutline}>
              <Icon name="tune" /> Change mode, pool or CPU
            </Link>
            <Link href="/play/friends" className={btnOutline}>
              <Icon name="person" /> Play a friend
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
