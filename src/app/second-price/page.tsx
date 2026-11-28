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
import { setSeed } from "@/lib/rng";
import { simulateSeries, teamStrength } from "@/lib/simulation";
import { useModeDraft } from "@/lib/useModeDraft";
import PageSkeleton from "@/components/PageSkeleton";

const DEFAULT_DIFFICULTY: CpuDifficulty = "starter";

export default function SecondPricePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SecondPriceInner />
    </Suspense>
  );
}

/**
 * Second Price: the standard 5-man, $25 auction as a Vickrey auction. The top
 * bid wins but pays the runner-up's bid ($1 if the other side passed), so the
 * best play is to bid what a player is really worth to you.
 */
function SecondPriceInner() {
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
    setSeed(`second-price-${Date.now()}`);
    const requested = params.get("category");
    const poolId = requested && isValidPoolId(requested) ? requested : pickRandomPool();
    setDraft({
      ...createModeDraft({
        category: poolId,
        pool: drawPool(poolId),
        difficulty: DIFFICULTY,
      }),
      secondPrice: true,
    });
  }, [setDraft, params, DIFFICULTY]);

  const done = draft?.phase === "done";
  const series = useMemo(
    () =>
      draft && done
        ? simulateSeries(draft.userRoster, draft.cpuRoster, draft.category, `second-price-${draft.category}`)
        : null,
    [draft, done],
  );

  if (!draft) {
    return (
      <main className="flex min-h-screen items-center justify-center text-neutral-500">Setting up the auction…</main>
    );
  }

  const banner = (
    <div className="rounded-xl border border-violet-400/20 bg-violet-400/5 px-4 py-2.5 text-center text-xs text-violet-200">
      <Icon name="counter_2" /> The top bid wins but pays the runner-up&rsquo;s bid ($1 if they passed). Bid what a
      player is really worth to you.
    </div>
  );

  if (!done || !series) {
    return (
      <DraftBoard
        draft={draft}
        categoryName={
          <>
            <IconText text="2️⃣ Second Price · " />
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
            mode: "second-price",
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
