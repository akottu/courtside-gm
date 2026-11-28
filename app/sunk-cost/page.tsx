"use client";

import { IconText } from "@/components/Icon";
import { PoolLabel } from "@/components/TeamBadge";
import Icon from "@/components/Icon";
import { Suspense, useEffect, useMemo, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { parseDifficulty, type CpuDifficulty } from "@/lib/cpu";
import DraftBoard from "@/components/draft/DraftBoard";
import ModeResults, { ResultActions } from "@/components/draft/ModeResults";
import { rerunUrl, useGameOrigin } from "@/lib/gameOrigin";
import ModeSaveIndicator from "@/components/ModeSaveIndicator";
import { chemistryBoost } from "@/lib/chemistry";
import { createModeDraft, rulesOf } from "@/lib/draft";
import { SUNK_COST_BUDGET } from "@/lib/modes";
import { historyOf, serializeModeRoster, seriesLogOf } from "@/lib/modeSave";
import { drawPool, isValidPoolId } from "@/lib/pools";
import { pickRandomPool } from "@/lib/randomPool";
import { setSeed } from "@/lib/rng";
import { simulateSeries, teamStrength } from "@/lib/simulation";
import { useModeDraft } from "@/lib/useModeDraft";
import PageSkeleton from "@/components/PageSkeleton";

const DEFAULT_DIFFICULTY: CpuDifficulty = "starter";

export default function SunkCostPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SunkCostInner />
    </Suspense>
  );
}

/**
 * Sunk Cost: the standard 5-man auction as an all-pay auction. $50 each, and
 * a bid you lose is still spent. A tie refunds both; a second tie is a coin
 * flip where only the winner pays.
 */
function SunkCostInner() {
  const params = useSearchParams();
  // Custom games vs a CPU pass ?category= and ?diff=; random and Starter otherwise.
  const DIFFICULTY = parseDifficulty(params.get("diff"), DEFAULT_DIFFICULTY);
  const { draft, setDraft, bid, pass, place } = useModeDraft(null);
  const origin = useGameOrigin();
  const initRef = useRef(false);

  // Set up after mount so the server render and the first client render agree.
  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;
    setSeed(`sunk-cost-${Date.now()}`);
    const requested = params.get("category");
    const poolId = requested && isValidPoolId(requested) ? requested : pickRandomPool();
    setDraft({
      ...createModeDraft({
        category: poolId,
        pool: drawPool(poolId),
        difficulty: DIFFICULTY,
        userBudget: SUNK_COST_BUDGET,
        cpuBudget: SUNK_COST_BUDGET,
        economyBudget: SUNK_COST_BUDGET,
      }),
      allPay: true,
    });
  }, [setDraft, params, DIFFICULTY]);

  const done = draft?.phase === "done";
  const series = useMemo(
    () =>
      draft && done
        ? simulateSeries(draft.userRoster, draft.cpuRoster, draft.category, `sunk-cost-${draft.category}`)
        : null,
    [draft, done],
  );

  if (!draft) {
    return (
      <main className="flex min-h-screen items-center justify-center text-neutral-500">Setting up the auction…</main>
    );
  }

  const banner = (
    <div className="rounded-xl border border-violet-400/20 bg-violet-400/5 text-violet-200 px-4 py-2.5 text-center text-xs ">
      <Icon name="money_off" /> $50 each, and a bid you lose is still spent. Ties refund both bids. Pick your fights.
    </div>
  );

  if (!done || !series) {
    return (
      <DraftBoard
        draft={draft}
        categoryName={
          <>
            <IconText text="💸 Sunk Cost · " />
            <PoolLabel id={draft.category} />
          </>
        }
        onBid={bid}
        onPass={pass}
        onPlace={place}
        top={banner}
      />
    );
  }

  const userStrength = teamStrength(draft.userRoster) + chemistryBoost(draft.userRoster, draft.category);
  const cpuStrength = teamStrength(draft.cpuRoster) + chemistryBoost(draft.cpuRoster, draft.category);
  const labels = rulesOf(draft).slotLabels as string[];
  const won = series.winner === "user";

  return (
    <ModeResults
      draft={draft}
      series={series}
      userStrength={userStrength}
      cpuStrength={cpuStrength}
      recapSeries={series}
      resultText={
        won ? `YOU WIN ${series.userWins}-${series.cpuWins}!` : `CPU WINS ${series.cpuWins}-${series.userWins}`
      }
      status={banner}
      save={
        <ModeSaveIndicator
          difficulty={DIFFICULTY}
          params={{
            mode: "sunk-cost",
            category: draft.category,
            userRoster: serializeModeRoster(draft.userRoster, labels),
            cpuRoster: serializeModeRoster(draft.cpuRoster, labels),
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
        <ResultActions
          origin={origin}
          onRunItBack={() => (window.location.href = rerunUrl(draft.category))}
          onNewPool={() => (window.location.href = rerunUrl(null))}
        />
      }
    />
  );
}
