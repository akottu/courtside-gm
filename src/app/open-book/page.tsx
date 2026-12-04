"use client";

import { IconText } from "@/components/ui/Icon";
import { PoolLabel } from "@/components/ui/TeamBadge";
import Icon from "@/components/ui/Icon";
import { Suspense, useEffect, useMemo, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { parseDifficulty, type CpuDifficulty } from "@/domain/cpu/cpu";
import DraftBoard from "@/components/draft/DraftBoard";
import ModeResults, { ResultActions } from "@/components/draft/ModeResults";
import { rerunUrl, useGameOrigin } from "@/hooks/gameOrigin";
import ModeSaveIndicator from "@/components/results/ModeSaveIndicator";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { createModeDraft, rulesOf } from "@/domain/draft/draft";
import { historyOf, serializeModeRoster, seriesLogOf } from "@/domain/modes/modeRecord";
import { drawPool, isValidPoolId } from "@/domain/players/pools";
import { pickRandomPool } from "@/domain/players/randomPool";
import { seedBrowserGame } from "@/domain/rng";
import { simulateSeries, teamStrength } from "@/domain/simulation/simulation";
import { useModeDraft } from "@/hooks/useModeDraft";
import { useModeWeekRun } from "@/hooks/useModeOfTheWeek";
import PageSkeleton from "@/components/ui/PageSkeleton";
import NewGamePerUrl from "@/components/draft/NewGamePerUrl";
import CenteredMessage from "@/components/ui/CenteredMessage";
import UpNext from "@/components/draft/UpNext";

const DEFAULT_DIFFICULTY: CpuDifficulty = "starter";

export default function OpenBookPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NewGamePerUrl>
        <OpenBookInner />
      </NewGamePerUrl>
    </Suspense>
  );
}

/**
 * Open Book: the standard 5-man, $25 auction with nothing hidden: you see
 * every player still to come and the order they'll come up in, so you can
 * plan every bid (the CPU always could).
 */
function OpenBookInner() {
  const router = useRouter();
  const params = useSearchParams();
  // Custom games vs a CPU pass ?category= and ?diff=; random and Starter otherwise.
  // Mode of the Week (?week=): its pool, CPU level and seed, the same for everyone.
  const modeWeek = useModeWeekRun("open-book");
  const week = modeWeek?.week ?? null;
  const DIFFICULTY = week?.cpu ?? parseDifficulty(params.get("diff"), DEFAULT_DIFFICULTY);
  const { draft, setDraft, bid, pass, place } = useModeDraft(null);
  const origin = useGameOrigin();
  const initRef = useRef(false);

  // Set up after mount so the server render and the first client render agree.
  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;
    seedBrowserGame(week?.seed ?? `open-book-${Date.now()}`);
    const requested = week?.pool ?? params.get("category");
    const poolId = requested && isValidPoolId(requested) ? requested : pickRandomPool();
    setDraft(createModeDraft({ category: poolId, pool: drawPool(poolId), difficulty: DIFFICULTY, mode: "open-book" }));
  }, [week, setDraft, params, DIFFICULTY]);

  const done = draft?.phase === "done";
  const series = useMemo(
    () =>
      draft && done
        ? simulateSeries(draft.userRoster, draft.cpuRoster, draft.category, `open-book-${draft.category}`)
        : null,
    [draft, done],
  );

  if (!draft) {
    return (
      <CenteredMessage busy fullScreen>
        Setting up the auction…
      </CenteredMessage>
    );
  }

  const banner = (
    <div className="rounded-xl border border-amber-400/20 bg-amber-400/5 px-4 py-2.5 text-center text-xs text-amber-200">
      <Icon name="visibility" /> Nothing hidden: every player still to come is listed below the card, in the order
      they&rsquo;ll come up. Plan your money around them.
    </div>
  );

  if (!done || !series) {
    return (
      <DraftBoard
        draft={draft}
        categoryName={
          <>
            <IconText text="👀 Open Book · " />
            <PoolLabel id={draft.category} />
          </>
        }
        onBid={bid}
        onPass={pass}
        onPlace={place}
        top={banner}
        belowCard={<UpNext draft={draft} />}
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
          modeWeek={modeWeek}
          difficulty={DIFFICULTY}
          params={{
            mode: "open-book",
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
  );
}
