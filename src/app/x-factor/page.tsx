"use client";

import Icon, { IconText } from "@/components/Icon";
import { PoolLabel } from "@/components/TeamBadge";
import { Suspense, useEffect, useMemo, useRef } from "react";
import { useSearchParams } from "next/navigation";
import DraftBoard from "@/components/draft/DraftBoard";
import ModeResults, { ResultActions } from "@/components/draft/ModeResults";
import ModeSaveIndicator from "@/components/ModeSaveIndicator";
import { XFactorProvider } from "@/components/TraitChip";
import { parseDifficulty } from "@/lib/cpu";
import { rulesOf } from "@/lib/draft";
import { rerunUrl, useGameOrigin } from "@/lib/gameOrigin";
import { historyOf, serializeModeRoster, seriesLogOf } from "@/lib/modeSave";
import { createSoloModeDraft, modeStrength } from "@/lib/modes";
import { isValidPoolId } from "@/lib/pools";
import { pickRandomPool } from "@/lib/randomPool";
import { setSeed } from "@/lib/rng";
import { useModeDraft } from "@/lib/useModeDraft";
import { xfactorSeries } from "@/lib/xfactorSeries";
import PageSkeleton from "@/components/PageSkeleton";

export default function XFactorPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <XFactorInner />
    </Suspense>
  );
}

/**
 * X-Factor vs the CPU: a Standard draft where every player carries a trait
 * that may fire each game. Its own mode since Nov 25 2026 (before, it was a
 * setting on any Custom Game), with its own standings and rating.
 */
function XFactorInner() {
  const params = useSearchParams();
  const difficulty = parseDifficulty(params.get("diff"), "starter");
  const { draft, setDraft, bid, pass, place } = useModeDraft(null);
  const origin = useGameOrigin();
  const seedRef = useRef<string | null>(null);

  useEffect(() => {
    if (seedRef.current) return;
    seedRef.current = `xfactor-${Date.now()}`;
    setSeed(seedRef.current);
    const requested = params.get("category");
    const poolId = requested && isValidPoolId(requested) ? requested : pickRandomPool(10);
    setDraft(createSoloModeDraft("xfactor", poolId, difficulty));
  }, [difficulty, params, setDraft]);

  const done = draft?.phase === "done";
  const series = useMemo(() => {
    if (!draft || !done || !seedRef.current) return null;
    setSeed(`${seedRef.current}:series`);
    return xfactorSeries(draft, "xf");
  }, [draft, done]);

  if (!draft)
    return <main className="flex min-h-screen items-center justify-center text-neutral-500">Handing out traits…</main>;

  const banner = (
    <div className="rounded-xl border border-violet-400/20 bg-violet-400/5 text-violet-200 px-4 py-2.5 text-center text-xs ">
      <Icon name="star_shine" /> Every player has a trait that may fire each game. Green helps, red hurts.
    </div>
  );

  if (!done || !series) {
    return (
      <XFactorProvider value={draft.xfactor}>
        <DraftBoard
          draft={draft}
          categoryName={
            <>
              <IconText text="✨ X-Factor · " />
              <PoolLabel id={draft.category} />
            </>
          }
          onBid={bid}
          onPass={pass}
          onPlace={place}
          top={banner}
        />
      </XFactorProvider>
    );
  }

  const userStrength = modeStrength("xfactor", draft.userRoster, draft.category);
  const cpuStrength = modeStrength("xfactor", draft.cpuRoster, draft.category);
  const won = series.winner === "user";
  const labels = rulesOf(draft).slotLabels as string[];
  return (
    <XFactorProvider value={draft.xfactor}>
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
            difficulty={difficulty}
            params={{
              mode: "xfactor",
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
    </XFactorProvider>
  );
}
