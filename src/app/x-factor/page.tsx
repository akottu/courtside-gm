"use client";

import Icon, { IconText } from "@/components/ui/Icon";
import { PoolLabel } from "@/components/ui/TeamBadge";
import { Suspense, useEffect, useMemo, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import DraftBoard from "@/components/draft/DraftBoard";
import ModeResults, { ResultActions } from "@/components/draft/ModeResults";
import ModeSaveIndicator from "@/components/results/ModeSaveIndicator";
import { XFactorProvider } from "@/components/ui/TraitChip";
import { parseDifficulty } from "@/domain/cpu/cpu";
import { rulesOf } from "@/domain/draft/draft";
import { rerunUrl, useGameOrigin } from "@/hooks/gameOrigin";
import { historyOf, serializeModeRoster, seriesLogOf } from "@/domain/modes/modeRecord";
import { createSoloModeDraft, modeStrength } from "@/domain/modes/modes";
import { isValidPoolId } from "@/domain/players/pools";
import { pickRandomPool } from "@/domain/players/randomPool";
import { seedBrowserGame, withSeed } from "@/domain/rng";
import { useModeDraft } from "@/hooks/useModeDraft";
import { useModeWeekRun } from "@/hooks/useModeOfTheWeek";
import { xfactorSeries } from "@/domain/modes/xfactorSeries";
import PageSkeleton from "@/components/ui/PageSkeleton";
import NewGamePerUrl from "@/components/draft/NewGamePerUrl";
import CenteredMessage from "@/components/ui/CenteredMessage";

export default function XFactorPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NewGamePerUrl>
        <XFactorInner />
      </NewGamePerUrl>
    </Suspense>
  );
}

/**
 * X-Factor vs the CPU: a Standard draft where every player carries a trait
 * that may fire each game. Its own mode since Nov 25 2026 (before, it was a
 * setting on any Custom Game), with its own standings and rating.
 */
function XFactorInner() {
  const router = useRouter();
  const params = useSearchParams();
  // Mode of the Week (?week=): its pool, CPU level and seed, the same for everyone.
  const modeWeek = useModeWeekRun("xfactor");
  const week = modeWeek?.week ?? null;
  const difficulty = week?.cpu ?? parseDifficulty(params.get("diff"), "starter");
  const { draft, setDraft, bid, pass, place } = useModeDraft(null);
  const origin = useGameOrigin();
  const seedRef = useRef<string | null>(null);

  useEffect(() => {
    if (seedRef.current) return;
    seedRef.current = week?.seed ?? `xfactor-${Date.now()}`;
    seedBrowserGame(seedRef.current);
    const requested = week?.pool ?? params.get("category");
    const poolId = requested && isValidPoolId(requested) ? requested : pickRandomPool(10);
    setDraft(createSoloModeDraft("xfactor", poolId, difficulty));
  }, [week, difficulty, params, setDraft]);

  const done = draft?.phase === "done";
  const series = useMemo(() => {
    if (!draft || !done || !seedRef.current) return null;
    return withSeed(`${seedRef.current}:series`, () => xfactorSeries(draft, "xf"));
  }, [draft, done]);

  if (!draft)
    return (
      <CenteredMessage busy fullScreen>
        Handing out traits…
      </CenteredMessage>
    );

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
            modeWeek={modeWeek}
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
            onRunItBack={() => router.push(rerunUrl(draft.category))}
            onNewPool={() => router.push(rerunUrl(null))}
          />
        }
      />
    </XFactorProvider>
  );
}
