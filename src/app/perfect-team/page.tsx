"use client";

import GameInfoButtons from "@/components/play/GameInfoButtons";
import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import SiteHeader from "@/components/site/SiteHeader";
import PerfectTeamBoard from "@/components/modes/PerfectTeamBoard";
import PuzzleRatingNote from "@/components/modes/PuzzleRatingNote";
import PageSkeleton from "@/components/ui/PageSkeleton";
import { PoolLabel } from "@/components/ui/TeamBadge";
import { useAuth } from "@/hooks/AuthContext";
import { usePuzzleRating } from "@/hooks/usePuzzleRating";
import { useRecordPuzzleDay } from "@/hooks/usePuzzleDays";
import {
  dailyPuzzleId,
  parsePuzzleId,
  poolPuzzleId,
  PUZZLE_DRAW_MARGIN,
  puzzlePlayers,
  PUZZLES_PER_POOL,
} from "@/domain/modes/perfectPuzzles";
import { PERFECT_BUDGET } from "@/domain/modes/perfectTeam";
import { currentDay } from "@/domain/progression/missions";
import { viablePools } from "@/domain/players/randomPool";

export default function PerfectTeamPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PerfectTeamInner />
    </Suspense>
  );
}

/**
 * Perfect Team (src/domain/modes/perfectTeam): every puzzle is rated
 * (src/domain/modes/perfectPuzzles). Today's puzzle by default; ?puzzle= plays
 * one by id (older ?category=&n= links still work); "Next puzzle" asks the
 * server for one near your rating.
 */
function PerfectTeamInner() {
  const params = useSearchParams();
  const router = useRouter();
  const { user, signInWithGoogle } = useAuth();
  const { attempt, submit, reset, next } = usePuzzleRating();
  const recordDay = useRecordPuzzleDay("perfect-team");
  const today = currentDay();
  const pools = viablePools();
  const ref = useMemo(() => {
    const id =
      params.get("puzzle") ??
      (params.get("category")
        ? poolPuzzleId(params.get("category")!, Number(params.get("n") ?? 1))
        : dailyPuzzleId(today));
    return parsePuzzleId(id, pools, today) ?? parsePuzzleId(dailyPuzzleId(today), pools, today)!;
  }, [params, pools, today]);
  const priced = useMemo(() => puzzlePlayers(ref), [ref]);
  const [round, setRound] = useState(0);
  const [loadingNext, setLoadingNext] = useState(false);

  async function goNext() {
    setLoadingNext(true);
    // Signed in: the server picks one near your rating. Signed out: any puzzle.
    const id =
      (user ? await next() : null) ??
      poolPuzzleId(pools[Math.floor(Math.random() * pools.length)], 1 + Math.floor(Math.random() * PUZZLES_PER_POOL));
    setLoadingNext(false);
    reset();
    router.push(`/perfect-team?puzzle=${encodeURIComponent(id)}`);
  }

  function again() {
    reset();
    setRound((r) => r + 1);
  }

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-4xl flex-col gap-5 px-4 py-6">
        <GameInfoButtons mode="perfect-team" poolId={ref.category} className="-mb-3" />
        <div className="flex flex-col gap-1">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-violet-300">
            {ref.daily ? "Today's puzzle" : "Rated puzzle"}
          </p>
          <h1 className="text-2xl font-extrabold text-white">
            Perfect Team · <PoolLabel id={ref.category} />
          </h1>
          <p className="text-sm text-neutral-400">
            No opponent, no bidding. Every player has a price and you have ${PERFECT_BUDGET}. Pick the five who make the
            best team; chemistry counts and everyone plays his best position. Hit the top score to win the puzzle;
            within {PUZZLE_DRAW_MARGIN.toFixed(1)} of it is a draw.
          </p>
        </div>
        <PerfectTeamBoard
          key={`${ref.id}-${round}`}
          priced={priced}
          category={ref.category}
          onLockIn={({ picks, percent }) => {
            if (ref.daily && round === 0) recordDay(percent === 100 ? "Perfect!" : `${percent}% of perfect`);
            if (user && round === 0) void submit(ref.id, picks);
          }}
          ratingNote={
            round === 0 ? (
              <PuzzleRatingNote attempt={attempt} signedIn={!!user} onSignIn={() => void signInWithGoogle()} />
            ) : (
              <p className="text-sm text-neutral-500">A retry isn&apos;t rated.</p>
            )
          }
          actions={
            <>
              <button
                onClick={again}
                className="min-h-11 rounded-xl border border-neutral-700 px-4 text-sm font-bold text-neutral-200 hover:bg-white/5"
              >
                Try this one again
              </button>
              <button
                onClick={() => void goNext()}
                disabled={loadingNext}
                className="flex min-h-11 items-center rounded-xl bg-brand-500 px-4 text-sm font-extrabold text-neutral-950 hover:bg-brand-400 disabled:opacity-60"
              >
                {loadingNext ? "Finding one…" : "Next puzzle"}
              </button>
            </>
          }
        />
      </main>
    </>
  );
}
