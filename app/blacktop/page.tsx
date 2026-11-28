"use client";

import { IconText } from "@/components/Icon";
import { PoolLabel } from "@/components/TeamBadge";
import { parseDifficulty, type CpuDifficulty } from "@/lib/cpu";
import { Suspense, useEffect, useMemo, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import DraftBoard from "@/components/draft/DraftBoard";
import ModeResults, { ResultActions } from "@/components/draft/ModeResults";
import { rerunUrl, useGameOrigin } from "@/lib/gameOrigin";
import ModeSaveIndicator from "@/components/ModeSaveIndicator";
import {
  BLACKTOP_BUDGET,
  BLACKTOP_POOL_SIZE,
  BLACKTOP_POSITION_LABELS,
  blacktopTeamStrength,
  simulateBlacktopSeries,
} from "@/lib/blacktop";
import { createModeDraft, rulesOf } from "@/lib/draft";
import { historyOf, serializeModeRoster, seriesLogOf } from "@/lib/modeSave";
import { getPool, isValidPoolId } from "@/lib/pools";
import { pickRandomPool } from "@/lib/randomPool";
import { random, setSeed } from "@/lib/rng";
import { useModeDraft } from "@/lib/useModeDraft";
import PageSkeleton from "@/components/PageSkeleton";

export default function BlacktopPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <BlacktopInner />
    </Suspense>
  );
}

const DEFAULT_DIFFICULTY: CpuDifficulty = "starter";

function BlacktopInner() {
  const router = useRouter();
  const params = useSearchParams();
  // Custom games vs a CPU pass ?diff=; the mode's own default otherwise.
  const DIFFICULTY = parseDifficulty(params.get("diff"), DEFAULT_DIFFICULTY);
  const { draft, setDraft, bid, pass, place } = useModeDraft(null);
  const origin = useGameOrigin();
  const initRef = useRef(false);

  // 3v3: six players from the pool (three per team), $15 each.
  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;
    const requested = params.get("category");
    const poolId = requested && isValidPoolId(requested) ? requested : pickRandomPool(BLACKTOP_POOL_SIZE);
    setSeed(`blacktop-${Date.now()}`);
    const pool = [...getPool(poolId)].sort(() => random("bt-shuffle") - 0.5).slice(0, BLACKTOP_POOL_SIZE);
    if (pool.length < BLACKTOP_POOL_SIZE) {
      router.replace("/");
      return;
    }
    setDraft(
      createModeDraft({
        category: poolId,
        pool,
        difficulty: DIFFICULTY,
        rules: "blacktop",
        userBudget: BLACKTOP_BUDGET,
        cpuBudget: BLACKTOP_BUDGET,
      }),
    );
  }, [params, router, setDraft, DIFFICULTY]);

  const done = draft?.phase === "done";
  const series = useMemo(
    () => (draft && done ? simulateBlacktopSeries(draft.userRoster, draft.cpuRoster, draft.category) : null),
    [draft, done],
  );

  if (!draft) {
    return (
      <main className="flex min-h-screen items-center justify-center text-neutral-500">Setting up the court…</main>
    );
  }

  if (!done || !series) {
    return (
      <DraftBoard
        draft={draft}
        categoryName={
          <>
            <IconText text="🏀 Blacktop 3v3 · " />
            <PoolLabel id={draft.category} />
          </>
        }
        onBid={bid}
        onPass={pass}
        onPlace={place}
        top={
          <div className="rounded-xl border border-violet-400/20 bg-violet-400/5 text-violet-200 px-4 py-2.5 text-center text-xs ">
            Guard · Wing · Big &mdash; $15 each, one game to 21. 1s inside the arc, 2s outside.
          </div>
        }
      />
    );
  }

  const game = series.games[0];
  const won = series.winner === "user";
  const userStrength = blacktopTeamStrength(draft.userRoster, draft.category);
  const cpuStrength = blacktopTeamStrength(draft.cpuRoster, draft.category);
  const slotNames = rulesOf(draft).slotLabels.map((p) => BLACKTOP_POSITION_LABELS[p] ?? p);

  return (
    <ModeResults
      draft={draft}
      series={series}
      seriesTitle="Game to 21"
      gameLabel={() => "Final"}
      resultText={won ? `YOU WIN ${game.userScore}-${game.cpuScore}!` : `YOU LOSE ${game.userScore}-${game.cpuScore}`}
      userStrength={userStrength}
      cpuStrength={cpuStrength}
      save={
        <ModeSaveIndicator
          difficulty={DIFFICULTY}
          params={{
            mode: "blacktop",
            category: draft.category,
            userRoster: serializeModeRoster(draft.userRoster, slotNames),
            cpuRoster: serializeModeRoster(draft.cpuRoster, slotNames),
            userAvgRating: userStrength,
            cpuAvgRating: cpuStrength,
            seriesResult: "1-0",
            userWon: won,
            draftHistory: historyOf(draft.history),
            seriesLog: seriesLogOf(series),
          }}
        />
      }
      actions={
        <ResultActions
          origin={origin}
          onRunItBack={() => (window.location.href = rerunUrl(draft.category))}
          onNewPool={() => (window.location.href = rerunUrl(null))}
        />
      }
    />
  );
}
