"use client";

import Title from "@/components/kit/Title";
import Eyebrow from "@/components/kit/Eyebrow";
import PuzzleClock from "@/components/modes/PuzzleClock";
import { usePuzzleTimer } from "@/hooks/usePuzzleTimer";
import PuzzleActions from "@/components/modes/PuzzleActions";
import GameInfoButtons from "@/components/play/GameInfoButtons";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import SiteHeader from "@/components/site/SiteHeader";
import PerfectTeamBoard from "@/components/modes/PerfectTeamBoard";
import PuzzleRatingNote from "@/components/modes/PuzzleRatingNote";
import PuzzleStandings from "@/components/modes/PuzzleStandings";
import PageSkeleton from "@/components/ui/PageSkeleton";
import { PoolLabel } from "@/components/ui/TeamBadge";
import { useAuth } from "@/hooks/AuthContext";
import { usePuzzleStart } from "@/hooks/usePuzzleDayBoard";
import { usePuzzleRating } from "@/hooks/usePuzzleRating";
import { useMyPuzzleTry, useRecordPuzzleDay } from "@/hooks/usePuzzleDays";
import { readCached, writeCached } from "@/hooks/useCachedState";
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
  const startedAt = usePuzzleStart("perfect-team", ref.daily);
  const [lockedIn, setLockedIn] = useState(false);
  const seconds = usePuzzleTimer(startedAt, lockedIn);
  // Today's puzzle already played (this browser, or the account on another device): open on its recap.
  const cacheKey = `perfect:${ref.id}`;
  const mine = useMyPuzzleTry("perfect-team", ref.daily);
  const [restored, setRestored] = useState<number[] | null>(null);
  useEffect(() => {
    setRestored(ref.daily ? (readCached<number[]>(cacheKey) ?? null) : null);
  }, [ref.daily, cacheKey]);
  useEffect(() => {
    if (!ref.daily || !mine?.picks || readCached<number[]>(cacheKey)) return;
    writeCached(cacheKey, mine.picks);
    setRestored(mine.picks);
  }, [mine, ref.daily, cacheKey]);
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
          <div className="flex items-center justify-between gap-3">
            <Eyebrow className="text-violet-300">{ref.daily ? "Today's puzzle" : "Rated puzzle"}</Eyebrow>
            {/* Not over a try reopened on its recap: its time is on the board. */}
            {!restored && <PuzzleClock seconds={seconds} done={lockedIn} />}
          </div>
          <Title size="message" className="text-white">
            Perfect Team · <PoolLabel id={ref.category} />
          </Title>
          <p className="text-sm text-neutral-400">
            No opponent, no bidding. Every player has a price and you have ${PERFECT_BUDGET}. Pick the five who make the
            best team; chemistry counts and everyone plays his best position. Hit the top score to win the puzzle;
            within {PUZZLE_DRAW_MARGIN.toFixed(1)} of it is a draw.
          </p>
        </div>
        <PerfectTeamBoard
          key={`${ref.id}-${round}-${round === 0 && restored ? "recap" : "fresh"}`}
          restored={round === 0 ? (restored ?? undefined) : undefined}
          priced={priced}
          category={ref.category}
          onLockIn={({ picks, percent }) => {
            if (ref.daily && round === 0) {
              setLockedIn(true);
              recordDay(percent === 100 ? "Perfect!" : `${percent}% of perfect`);
              writeCached(cacheKey, picks);
            }
            if (user && round === 0) void submit(ref.id, picks);
          }}
          standings={<PuzzleStandings format="perfect-team" day={today} refresh={attempt.status} />}
          ratingNote={
            round === 0 ? (
              <PuzzleRatingNote attempt={attempt} signedIn={!!user} onSignIn={() => void signInWithGoogle()} />
            ) : (
              <p className="text-sm text-neutral-500">A retry isn&apos;t rated.</p>
            )
          }
          actions={
            <PuzzleActions
              mode="perfect-team"
              primary={{
                label: loadingNext ? "Finding one…" : "Next puzzle",
                icon: "arrow_forward",
                onClick: () => void goNext(),
                disabled: loadingNext,
              }}
              secondary={{ label: "Try again", icon: "replay", onClick: again }}
            />
          }
        />
      </main>
    </>
  );
}
