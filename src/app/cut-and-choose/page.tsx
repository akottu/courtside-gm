"use client";

import { IconText } from "@/components/ui/Icon";
import { PoolLabel } from "@/components/ui/TeamBadge";
import { Suspense, useEffect, useMemo, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { parseDifficulty, type CpuDifficulty } from "@/domain/cpu/cpu";
import DraftBoard from "@/components/draft/DraftBoard";
import ModeResults, { ResultActions } from "@/components/draft/ModeResults";
import { rerunUrl, useGameOrigin } from "@/hooks/gameOrigin";
import ModeSaveIndicator from "@/components/results/ModeSaveIndicator";
import { createModeDraft, rulesOf } from "@/domain/draft/draft";
import { historyOf, serializeModeRoster, seriesLogOf } from "@/domain/modes/modeRecord";
import { modeStrength } from "@/domain/modes/modes";
import { startCutDraft } from "@/domain/modes/cutAndChoose";
import { drawPool, isValidPoolId } from "@/domain/players/pools";
import { pickRandomPool } from "@/domain/players/randomPool";
import { random, seedBrowserGame } from "@/domain/rng";
import { simulateSeries } from "@/domain/simulation/simulation";
import { useModeDraft } from "@/hooks/useModeDraft";
import { useModeWeekRun } from "@/hooks/useModeOfTheWeek";
import PageSkeleton from "@/components/ui/PageSkeleton";
import NewGamePerUrl from "@/components/draft/NewGamePerUrl";
import CenteredMessage from "@/components/ui/CenteredMessage";

const DEFAULT_DIFFICULTY: CpuDifficulty = "starter";

export default function CutAndChoosePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NewGamePerUrl>
        <CutAndChooseInner />
      </NewGamePerUrl>
    </Suspense>
  );
}

/**
 * You Cut, I Choose: no money. Ten players on the board; a coin flip picks
 * who cuts. The cutter splits them into two teams of five, the other side
 * takes one (src/domain/modes/cutAndChoose). Then a normal best-of-7.
 */
function CutAndChooseInner() {
  const router = useRouter();
  const params = useSearchParams();
  // Custom games vs a CPU pass ?category= and ?diff=; random and Starter otherwise.
  // Mode of the Week (?week=): its pool, CPU level and seed, the same for everyone.
  const modeWeek = useModeWeekRun("cut-and-choose");
  const week = modeWeek?.week ?? null;
  const DIFFICULTY = week?.cpu ?? parseDifficulty(params.get("diff"), DEFAULT_DIFFICULTY);
  const { draft, setDraft, place, nominate } = useModeDraft(null);
  const origin = useGameOrigin();
  const initRef = useRef(false);

  // Set up after mount so the server render and the first client render agree.
  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;
    seedBrowserGame(week?.seed ?? `cut-and-choose-${Date.now()}`);
    const requested = week?.pool ?? params.get("category");
    const poolId = requested && isValidPoolId(requested) ? requested : pickRandomPool();
    const fresh = createModeDraft({
      category: poolId,
      pool: drawPool(poolId),
      difficulty: DIFFICULTY,
      mode: "cut-and-choose",
    });
    setDraft(startCutDraft(fresh, random("cut-first") < 0.5 ? "user" : "cpu"));
  }, [week, setDraft, params, DIFFICULTY]);

  const done = draft?.phase === "done";
  const series = useMemo(
    () =>
      draft && done
        ? simulateSeries(draft.userRoster, draft.cpuRoster, draft.category, `cut-and-choose-${draft.category}`)
        : null,
    [draft, done],
  );

  if (!draft) {
    return (
      <CenteredMessage busy fullScreen>
        Setting up the board…
      </CenteredMessage>
    );
  }

  if (!done || !series) {
    return (
      <DraftBoard
        draft={draft}
        categoryName={
          <>
            <IconText text="🍰 You Cut, I Choose · " />
            <PoolLabel id={draft.category} />
          </>
        }
        // Nobody bids: the board is split, then a team taken.
        onBid={() => {}}
        onPass={() => {}}
        onPlace={place}
        onNominate={nominate}
        modeId="cut-and-choose"
      />
    );
  }

  const userStrength = modeStrength("cut-and-choose", draft.userRoster, draft.category);
  const cpuStrength = modeStrength("cut-and-choose", draft.cpuRoster, draft.category);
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
      save={
        <ModeSaveIndicator
          modeWeek={modeWeek}
          difficulty={DIFFICULTY}
          params={{
            mode: "cut-and-choose",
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
          mode="cut-and-choose"
          onRunItBack={() => router.push(rerunUrl(draft.category))}
        />
      }
    />
  );
}
