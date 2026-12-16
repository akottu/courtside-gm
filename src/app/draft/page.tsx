"use client";

import { PoolLabel } from "@/components/ui/TeamBadge";
import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { isFamilyPool } from "@/domain/players/families";
import { canUserBid } from "@/domain/draft/draft";
import { useGame } from "@/hooks/GameContext";
import DraftBoard from "@/components/draft/DraftBoard";
import DraftTutorial from "@/components/draft/DraftTutorial";
import FirstDraftCoach from "@/components/draft/FirstDraftCoach";
import { useAuth } from "@/hooks/AuthContext";
import { currentChallenge } from "@/domain/progression/weeklyChallenge";
import { fetchChallenge } from "@/data/lineupChallenges";
import { isValidPoolId, playersByIds } from "@/domain/players/pools";
import { dailyTheme } from "@/domain/progression/dailyThemes";
import { challengeCpu } from "@/domain/progression/boardLevels";
import { categoryName } from "@/domain/simulation/stats";
import { isPoolUnlocked } from "@/domain/progression/poolUnlocks";
import { viablePools } from "@/domain/players/randomPool";
import { useCoins } from "@/hooks/useCoins";
import { useWins } from "@/hooks/useWins";
import type { CpuDifficulty } from "@/domain/cpu/cpu";
import PageSkeleton from "@/components/ui/PageSkeleton";
import CenteredMessage from "@/components/ui/CenteredMessage";
import { DEFAULT_POOL } from "@/domain/types";

const CPU_DIFFICULTIES = new Set<string>([
  "rookie",
  "pro",
  "starter",
  "all-star",
  "superstar",
  "hall-of-fame",
  "legend",
  "easy",
  "medium",
  "hard",
]);

// How long each free end-of-draft transfer stays on screen. Long enough to
// read the name off the card, short enough that five of them don't drag.
const FREE_AWARD_MS = 1600;

export default function DraftPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DraftPageInner />
    </Suspense>
  );
}

function DraftPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const challengeParam = searchParams.get("challenge");
  const dailyParam = searchParams.get("daily");
  const beatMyLineupParam = searchParams.get("beatMyLineup");
  const starsOnly = searchParams.get("stars") === "1";
  const scrubsOnly = searchParams.get("scrubs") === "1";
  // A guest's first draft (src/domain/draft/firstDraft): its pool opened for them, coached on the board.
  const firstParam = searchParams.get("first") === "1";
  // A challenge link must be for the week that's open right now, and needs a
  // signed-in player so the run can go on the standings.
  const challenge = challengeParam ? currentChallenge() : null;
  const challengeValid = !challengeParam || challenge?.week === challengeParam;
  const categoryParam = challenge ? challenge.category : searchParams.get("category");
  const { loading: authLoading, user } = useAuth();
  const { wins, loading: winsLoading } = useWins();
  const { purchasedPools, unlockedPools, loading: coinsLoading } = useCoins();
  const {
    draft,
    submitUserBid,
    submitUserPass,
    advanceReveal,
    advanceFreeAward,
    placePick,
    finishDraftAndSimulate,
    startDraft,
    startDailyDraft,
    startChallengeDraft,
    resumeDraft,
    challengeWeek,
    dailyDate,
    beatMyLineupId,
    firstDraft,
  } = useGame();
  const [simulated, setSimulated] = useState(false);
  const initializedRef = useRef(false);

  const validCategory =
    !dailyParam && !beatMyLineupParam && categoryParam && isValidPoolId(categoryParam) ? categoryParam : undefined;

  // Reset refs when search params change (e.g. Play Again with &t= bust).
  const paramsKey = searchParams.toString();
  useEffect(() => {
    initializedRef.current = false;
    setSimulated(false);
  }, [paramsKey]);

  // Initialize a fresh draft directly from the URL — don't depend on state
  // set by whatever page linked here, since navigation can outrace it.
  useEffect(() => {
    if (initializedRef.current) return;

    // The game left unfinished on this page (a refresh, or leaving and coming back): pick it up.
    if (resumeDraft()) {
      initializedRef.current = true;
      return;
    }

    // "Beat my lineup" challenge draft
    if (beatMyLineupParam) {
      initializedRef.current = true;
      void fetchChallenge(beatMyLineupParam).then((r) => {
        if (!r.ok) {
          router.replace("/");
          return;
        }
        const pool = playersByIds(r.challenge.category, r.challenge.pool as number[]);
        if (pool.length < 10) {
          router.replace("/");
          return;
        }
        startChallengeDraft(beatMyLineupParam, r.challenge.category, pool);
      });
      return;
    }

    // Daily themed draft
    if (dailyParam) {
      const daily = dailyTheme();
      if (daily.dateLabel !== dailyParam || daily.pool.length < 10) {
        router.replace("/");
        return;
      }
      initializedRef.current = true;
      startDailyDraft(daily.dateLabel, daily.theme.id, daily.pool);
      return;
    }

    // A random pool: one you've unlocked (picked here, where your unlocks are known).
    if (categoryParam === "random") {
      if (winsLoading || coinsLoading) return;
      const open = viablePools().filter((id) => isPoolUnlocked(id, wins, purchasedPools, unlockedPools));
      const q = new URLSearchParams(searchParams.toString());
      q.set("category", open[Math.floor(Math.random() * open.length)] ?? DEFAULT_POOL);
      router.replace(`/draft?${q.toString()}`);
      return;
    }

    if (!validCategory || !challengeValid) {
      router.replace("/");
      return;
    }
    // Brothers and fathers-and-sons are drafted as family package deals.
    if (!challenge && isFamilyPool(validCategory)) {
      router.replace(`/package-deal?${searchParams.toString()}`);
      return;
    }
    if (challenge) {
      if (authLoading) return;
      if (!user) {
        router.replace("/");
        return;
      }
    }
    // Pool unlock check — skip for weekly challenges, replays (user just played this pool)
    // and shared pool links (?try=1: a creator's list, played by their audience before it's unlocked).
    const isReplay = searchParams.get("replay") === "1" || searchParams.get("try") === "1" || firstParam;
    if (
      !challenge &&
      !isReplay &&
      !winsLoading &&
      !coinsLoading &&
      !isPoolUnlocked(validCategory, wins, purchasedPools, unlockedPools)
    ) {
      router.replace("/play/cpu");
      return;
    }
    // Wait for wins/coins to load before starting a non-challenge/non-replay draft
    if (!challenge && !isReplay && (winsLoading || coinsLoading)) return;
    const diffParam = searchParams.get("diff");
    const baseDifficulty: CpuDifficulty =
      diffParam && CPU_DIFFICULTIES.has(diffParam) ? (diffParam as CpuDifficulty) : "starter";
    // The Weekly Challenge's CPU is the week's (src/domain/progression/boardLevels challengeCpu).
    const difficulty: CpuDifficulty = challenge ? challengeCpu(challenge.week) : baseDifficulty;
    initializedRef.current = true;
    startDraft(
      validCategory,
      challenge?.week ?? null,
      challenge ? true : starsOnly,
      difficulty,
      scrubsOnly,
      isReplay,
      firstParam && !challenge,
    );
  }, [
    beatMyLineupParam,
    startChallengeDraft,
    categoryParam,
    validCategory,
    challengeValid,
    challenge,
    dailyParam,
    authLoading,
    user,
    router,
    startDraft,
    startDailyDraft,
    starsOnly,
    scrubsOnly,
    firstParam,
    wins,
    winsLoading,
    purchasedPools,
    unlockedPools,
    coinsLoading,
    searchParams,
    resumeDraft,
  ]);

  useEffect(() => {
    if (draft?.phase === "revealing" && draft.reveal) {
      // Play bid result sound
      const winner = draft.reveal.winner;
      if (winner === "user") {
        import("@/components/ui/sounds").then((s) => s.playBidWin()).catch(() => {});
      } else if (winner === "cpu") {
        import("@/components/ui/sounds").then((s) => s.playBidLoss()).catch(() => {});
      }
      // Coin-flip reveals get extra time so the flip animation can play out.
      const delay = draft.reveal.coinFlip ? 3200 : 1700;
      const t = setTimeout(() => advanceReveal(), delay);
      return () => clearTimeout(t);
    }
  }, [draft?.phase, draft?.reveal, advanceReveal]);

  // Walks the end-of-draft free transfers one at a time. Keyed on autoAward
  // as well as phase so the timer restarts for each player handed over, and
  // the last one gets its full time on screen before the draft finishes.
  useEffect(() => {
    if (draft?.phase !== "auto-awarding") return;
    const t = setTimeout(() => advanceFreeAward(), FREE_AWARD_MS);
    return () => clearTimeout(t);
  }, [draft?.phase, draft?.autoAward, advanceFreeAward]);

  // Once the user is out of budget, there's no bid for them to choose —
  // they automatically bid $0 on every remaining player (and can still win
  // it for free if the CPU doesn't outbid them).
  const userEligible = draft ? canUserBid(draft) : true;
  const currentPlayer = draft?.currentPlayer ?? null;
  useEffect(() => {
    if (draft?.phase === "bidding" && currentPlayer && !userEligible) {
      submitUserBid(0);
    }
  }, [draft?.phase, currentPlayer, userEligible, submitUserBid]);

  // Position-selection keyboard shortcuts: 1-5 map to PG..C (same order as
  // ROSTER_POSITIONS), placing into that slot if it's currently offered.
  useEffect(() => {
    if (draft?.phase !== "placing") return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const num = Number(e.key);
      if (num >= 1 && num <= 5 && draft?.placementOptions?.includes(num - 1)) {
        e.preventDefault();
        placePick(num - 1);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [draft, placePick]);

  // When the draft finishes, simulate the series and navigate to results.
  // Pass the draft directly so there's no ref/state timing issue.
  // The game left over from last time (still in memory when you come back
  // here without a full reload) isn't this visit's game: never finish it again.
  const staleDraftRef = useRef(draft);
  useEffect(() => {
    if (draft === staleDraftRef.current) return;
    if (draft?.phase === "done" && !simulated) {
      setSimulated(true);
      const result = finishDraftAndSimulate(draft);
      if (result) {
        router.push("/results");
      }
    }
  }, [draft, simulated, finishDraftAndSimulate, router]);

  if (!draft) {
    if (!validCategory && !dailyParam && !beatMyLineupParam) return null;
    return (
      <CenteredMessage busy fullScreen>
        Setting up the draft…
      </CenteredMessage>
    );
  }

  // Named from the game itself, not the address: a game picked back up may have come from another link.
  const catName = dailyDate ? (
    <PoolLabel id={draft.category} name={categoryName(draft.category)} />
  ) : beatMyLineupId ? (
    "Beat My Lineup"
  ) : (
    <PoolLabel id={draft.category} />
  );

  return (
    <>
      {!firstDraft && <DraftTutorial />}
      <DraftBoard
        draft={draft}
        top={firstDraft ? <FirstDraftCoach draft={draft} /> : undefined}
        categoryName={challengeWeek ? <>Weekly Challenge · {catName}</> : catName}
        onBid={submitUserBid}
        onPass={submitUserPass}
        onPlace={placePick}
      />
    </>
  );
}
