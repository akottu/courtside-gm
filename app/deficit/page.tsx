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
import { historyOf, serializeModeRoster, seriesLogOf } from "@/lib/modeSave";
import { drawPool, isValidPoolId } from "@/lib/pools";
import { pickRandomPool } from "@/lib/randomPool";
import { random, setSeed } from "@/lib/rng";
import { simulateSeries, teamStrength } from "@/lib/simulation";
import { useModeDraft } from "@/lib/useModeDraft";

const CPU_BUDGET = 25;
const DEFAULT_DIFFICULTY: CpuDifficulty = "starter";

export default function DeficitPage() {
  return (
    <Suspense fallback={null}>
      <DeficitInner />
    </Suspense>
  );
}

function DeficitInner() {
  const params = useSearchParams();
  // Custom games vs a CPU pass ?category= and ?diff=; random and Starter otherwise.
  const DIFFICULTY = parseDifficulty(params.get("diff"), DEFAULT_DIFFICULTY);
  const { draft, setDraft, bid, pass, place } = useModeDraft(null);
  const origin = useGameOrigin();
  const startingBudget = useRef(CPU_BUDGET);
  const initRef = useRef(false);

  // Random pool and a random $10-20 budget against the CPU's $25. Set up
  // after mount so the server render and the first client render agree.
  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;
    setSeed(`deficit-${Date.now()}`);
    const requested = params.get("category");
    const poolId = requested && isValidPoolId(requested) ? requested : pickRandomPool();
    const userBudget = 10 + Math.floor(random("deficit-budget") * 11);
    startingBudget.current = userBudget;
    setDraft(
      createModeDraft({
        category: poolId,
        pool: drawPool(poolId),
        difficulty: DIFFICULTY,
        userBudget,
        cpuBudget: CPU_BUDGET,
        mode: "deficit",
      }),
    );
  }, [setDraft, params, DIFFICULTY]);

  const done = draft?.phase === "done";
  const series = useMemo(
    () =>
      draft && done
        ? simulateSeries(draft.userRoster, draft.cpuRoster, draft.category, `deficit-${draft.category}`)
        : null,
    [draft, done],
  );

  if (!draft) {
    return (
      <main className="flex min-h-screen items-center justify-center text-neutral-500">Setting up the deficit…</main>
    );
  }

  const deficit = CPU_BUDGET - startingBudget.current;
  const banner = (
    <div className="rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-2.5 text-center text-xs text-red-300">
      <Icon name="trending_down" /> You start with{" "}
      <span className="font-bold text-red-400">${startingBudget.current}</span> vs the CPU&rsquo;s{" "}
      <span className="font-bold text-neutral-300">${CPU_BUDGET}</span> &mdash;{" "}
      <span className="font-bold text-red-400">${deficit} deficit</span>
    </div>
  );

  if (!done || !series) {
    return (
      <DraftBoard
        draft={draft}
        categoryName={
          <>
            <IconText text="📉 Deficit · " />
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
        won
          ? `UNDERDOG WINS ${series.userWins}-${series.cpuWins}!`
          : `DEFICIT TOO DEEP ${series.userWins}-${series.cpuWins}`
      }
      status={banner}
      save={
        <ModeSaveIndicator
          difficulty={DIFFICULTY}
          params={{
            mode: "deficit",
            category: draft.category,
            userRoster: serializeModeRoster(draft.userRoster, labels),
            cpuRoster: serializeModeRoster(draft.cpuRoster, labels),
            userAvgRating: userStrength,
            cpuAvgRating: cpuStrength,
            seriesResult: `${Math.max(series.userWins, series.cpuWins)}-${Math.min(series.userWins, series.cpuWins)}`,
            userWon: won,
            startBudget: startingBudget.current,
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
