"use client";

import { IconText } from "@/components/ui/Icon";
import { PoolLabel } from "@/components/ui/TeamBadge";
import { parseDifficulty, type CpuDifficulty } from "@/domain/cpu/cpu";
import { Suspense, useEffect, useMemo, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import DraftBoard from "@/components/draft/DraftBoard";
import ModeResults, { ResultActions } from "@/components/draft/ModeResults";
import { rerunUrl, useGameOrigin } from "@/hooks/gameOrigin";
import { FullGmDraftPanel, FullGmFrontOffice } from "@/components/draft/FullGmPanels";
import ModeSaveIndicator from "@/components/results/ModeSaveIndicator";
import { createModeDraft } from "@/domain/draft/draft";
import {
  GM_BUDGET,
  GM_POOL_SIZE,
  GM_POSITIONS,
  GM_POSITION_LABELS,
  facilityFor,
  gmTeamStrength,
  simulateGmSeries,
} from "@/domain/modes/fullGm";
import { historyOf, serializeModeRoster, seriesLogOf } from "@/domain/modes/modeRecord";
import { getPool, isValidPoolId } from "@/domain/players/pools";
import { pickRandomPool } from "@/domain/players/randomPool";
import { useOwnedPools } from "@/hooks/OwnedPools";
import { random, seedBrowserGame } from "@/domain/rng";
import { useModeDraft } from "@/hooks/useModeDraft";
import { useModeWeekRun } from "@/hooks/useModeOfTheWeek";
import PageSkeleton from "@/components/ui/PageSkeleton";
import NewGamePerUrl from "@/components/draft/NewGamePerUrl";
import CenteredMessage from "@/components/ui/CenteredMessage";

/** Saved at every step, so a refresh picks the game up where it was (src/data/activeGame). */
const GAME = { mode: "full-gm", label: "Full GM" };

export default function FullGmPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NewGamePerUrl>
        <FullGmInner />
      </NewGamePerUrl>
    </Suspense>
  );
}

// Full GM is always played against an All-Star CPU.
const DEFAULT_DIFFICULTY: CpuDifficulty = "all-star";
const SLOT_NAMES = GM_POSITIONS.map((p) => GM_POSITION_LABELS[p]);

function FullGmInner() {
  const canPlay = useOwnedPools();
  const router = useRouter();
  const params = useSearchParams();
  // Custom games vs a CPU pass ?diff=; the mode's own default otherwise.
  // The Daily Mode (?week=): its pool and CPU level; each try draws its own players.
  const modeWeek = useModeWeekRun("full-gm");
  const week = modeWeek?.week ?? null;
  const DIFFICULTY = week?.cpu ?? parseDifficulty(params.get("diff"), DEFAULT_DIFFICULTY);
  const { draft, setDraft, bid, pass, place, resume } = useModeDraft(null, undefined, GAME);
  const origin = useGameOrigin();
  const initRef = useRef(false);

  // 13-man rosters: 26 players from the pool, $100 each.
  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;
    const saved = resume();
    if (saved) {
      setDraft(saved.draft);
      return;
    }
    const requested = week?.pool ?? params.get("category");
    const poolId = requested && isValidPoolId(requested) ? requested : pickRandomPool(GM_POOL_SIZE, canPlay);
    seedBrowserGame(week ? `${week.seed}-${Date.now()}` : `fullgm-${Date.now()}`);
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
      }),
    );
  }, [canPlay, week, params, router, setDraft, DIFFICULTY, resume]);

  const done = draft?.phase === "done";
  const series = useMemo(
    () =>
      draft && done
        ? simulateGmSeries(draft.userRoster, draft.cpuRoster, undefined, draft.category, {
            user: draft.userBudget,
            cpu: draft.cpuBudget,
          })
        : null,
    [draft, done],
  );

  if (!draft) {
    return (
      <CenteredMessage busy fullScreen>
        Building the front office…
      </CenteredMessage>
    );
  }

  if (!done || !series) {
    return (
      <DraftBoard
        draft={draft}
        categoryName={
          <>
            <IconText text="📋 Full GM · " />
            <PoolLabel id={draft.category} />
          </>
        }
        onBid={bid}
        onPass={pass}
        onPlace={place}
        top={<FullGmDraftPanel moneyLeft={draft.userBudget} />}
      />
    );
  }

  const won = series.winner === "user";
  const userStrength = gmTeamStrength(draft.userRoster, draft.category) + facilityFor(draft.userBudget).bonus;
  const cpuStrength = gmTeamStrength(draft.cpuRoster, draft.category) + facilityFor(draft.cpuBudget).bonus;

  return (
    <ModeResults
      // Not a best-of-7 (NO_SERIES_ODDS_MODES, domain/simulation/goingIn.ts): no odds going in.
      odds={null}
      draft={draft}
      series={series}
      userStrength={userStrength}
      cpuStrength={cpuStrength}
      status={<FullGmFrontOffice draft={draft} opponent="CPU" />}
      save={
        <ModeSaveIndicator
          modeWeek={modeWeek}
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
        <ResultActions origin={origin} mode="full-gm" onRunItBack={() => router.push(rerunUrl(draft.category))} />
      }
    />
  );
}
