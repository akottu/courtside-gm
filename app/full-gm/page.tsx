"use client";

import { parseDifficulty, type CpuDifficulty } from "@/lib/cpu";
import { Suspense, useEffect, useMemo, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import DraftBoard from "@/components/draft/DraftBoard";
import ModeResults, { ResultButton } from "@/components/draft/ModeResults";
import { FullGmDraftPanel, FullGmFrontOffice } from "@/components/draft/FullGmPanels";
import ModeSaveIndicator from "@/components/ModeSaveIndicator";
import { createModeDraft } from "@/lib/draft";
import {
  GM_BUDGET,
  GM_POOL_SIZE,
  GM_POSITIONS,
  GM_POSITION_LABELS,
  facilityFor,
  gmTeamStrength,
  simulateGmSeries,
} from "@/lib/fullGm";
import { historyOf, serializeModeRoster, seriesLogOf } from "@/lib/modeSave";
import { getPool, isValidPoolId, poolName } from "@/lib/pools";
import { pickRandomPool } from "@/lib/randomPool";
import { random, setSeed } from "@/lib/rng";
import { useModeDraft } from "@/lib/useModeDraft";

export default function FullGmPage() {
  return (
    <Suspense fallback={null}>
      <FullGmInner />
    </Suspense>
  );
}

// Full GM is always played against an All-Star CPU.
const DEFAULT_DIFFICULTY: CpuDifficulty = "all-star";
const SLOT_NAMES = GM_POSITIONS.map((p) => GM_POSITION_LABELS[p]);

function FullGmInner() {
  const router = useRouter();
  const params = useSearchParams();
  // Custom games vs a CPU pass ?diff=; the mode's own default otherwise.
  const DIFFICULTY = parseDifficulty(params.get("diff"), DEFAULT_DIFFICULTY);
  const { draft, setDraft, bid, pass, place } = useModeDraft(null);
  const initRef = useRef(false);

  // 13-man rosters: 26 players from the pool, $100 each.
  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;
    const requested = params.get("category");
    const poolId = requested && isValidPoolId(requested) ? requested : pickRandomPool(GM_POOL_SIZE);
    setSeed(`fullgm-${Date.now()}`);
    const pool = [...getPool(poolId)].sort(() => random("gm-shuffle") - 0.5).slice(0, GM_POOL_SIZE);
    if (pool.length < GM_POOL_SIZE) {
      router.replace("/full-gm?category=legends");
      return;
    }
    setDraft(
      createModeDraft({
        category: poolId,
        pool,
        difficulty: DIFFICULTY,
        rules: "full-gm",
        userBudget: GM_BUDGET,
        cpuBudget: GM_BUDGET,
      })
    );
  }, [params, router, setDraft, DIFFICULTY]);

  const done = draft?.phase === "done";
  const series = useMemo(
    () =>
      draft && done
        ? simulateGmSeries(draft.userRoster, draft.cpuRoster, undefined, draft.category, { user: draft.userBudget, cpu: draft.cpuBudget })
        : null,
    [draft, done]
  );

  if (!draft) {
    return <main className="flex min-h-screen items-center justify-center text-neutral-500">Building the front office…</main>;
  }

  if (!done || !series) {
    return (
      <DraftBoard
        draft={draft}
        categoryName={`📋 Full GM · ${poolName(draft.category)}`}
        onBid={bid}
        onPass={pass}
        onPlace={place}
        top={
          <FullGmDraftPanel moneyLeft={draft.userBudget} />
        }
      />
    );
  }

  const won = series.winner === "user";
  const userStrength = gmTeamStrength(draft.userRoster, draft.category) + facilityFor(draft.userBudget).bonus;
  const cpuStrength = gmTeamStrength(draft.cpuRoster, draft.category) + facilityFor(draft.cpuBudget).bonus;

  return (
    <ModeResults
      draft={draft}
      series={series}
      userStrength={userStrength}
      cpuStrength={cpuStrength}
      status={
        <FullGmFrontOffice draft={draft} opponent="CPU" />
      }
      save={
        <ModeSaveIndicator
          difficulty={DIFFICULTY}
          params={{
            mode: "full-gm",
            category: draft.category,
            userRoster: serializeModeRoster(draft.userRoster, SLOT_NAMES),
            cpuRoster: serializeModeRoster(draft.cpuRoster, SLOT_NAMES),
            userAvgRating: userStrength,
            cpuAvgRating: cpuStrength,
            seriesResult: `${Math.max(series.userWins, series.cpuWins)}-${Math.min(series.userWins, series.cpuWins)}`,
            userWon: won,
            draftHistory: historyOf(draft.history),
            seriesLog: seriesLogOf(series),
          }}
        />
      }
      actions={
        <>
          <div className="flex gap-2">
            <ResultButton onClick={() => (window.location.href = `/full-gm?category=${draft.category}&t=${Date.now()}`)}>
              Run it back
            </ResultButton>
            <ResultButton variant="secondary" onClick={() => (window.location.href = `/full-gm?t=${Date.now()}`)}>
              New pool
            </ResultButton>
          </div>
          <ResultButton variant="quiet" onClick={() => (window.location.href = "/")}>
            Home
          </ResultButton>
        </>
      }
    />
  );
}
