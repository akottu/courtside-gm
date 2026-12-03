"use client";

import { IconText } from "@/components/ui/Icon";
import { PoolLabel } from "@/components/ui/TeamBadge";
import { parseDifficulty, type CpuDifficulty } from "@/domain/cpu/cpu";
import { Suspense, useEffect, useMemo, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import DraftBoard from "@/components/draft/DraftBoard";
import ModeResults, { ResultActions } from "@/components/draft/ModeResults";
import { rerunUrl, useGameOrigin } from "@/hooks/gameOrigin";
import ModeSaveIndicator from "@/components/results/ModeSaveIndicator";
import {
  BLACKTOP_BUDGET,
  BLACKTOP_POOL_SIZE,
  BLACKTOP_POSITION_LABELS,
  blacktopTeamStrength,
  simulateBlacktopSeries,
} from "@/domain/modes/blacktop";
import { createModeDraft, rulesOf } from "@/domain/draft/draft";
import { historyOf, serializeModeRoster, seriesLogOf } from "@/domain/modes/modeRecord";
import { getPool, isValidPoolId } from "@/domain/players/pools";
import { pickRandomPool } from "@/domain/players/randomPool";
import { random, seedBrowserGame } from "@/domain/rng";
import { useModeDraft } from "@/hooks/useModeDraft";
import { useModeWeekRun } from "@/hooks/useModeOfTheWeek";
import PageSkeleton from "@/components/ui/PageSkeleton";
import NewGamePerUrl from "@/components/draft/NewGamePerUrl";
import CenteredMessage from "@/components/ui/CenteredMessage";

export default function BlacktopPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NewGamePerUrl>
        <BlacktopInner />
      </NewGamePerUrl>
    </Suspense>
  );
}

const DEFAULT_DIFFICULTY: CpuDifficulty = "starter";

function BlacktopInner() {
  const router = useRouter();
  const params = useSearchParams();
  // Custom games vs a CPU pass ?diff=; the mode's own default otherwise.
  // Mode of the Week (?week=): its pool, CPU level and seed, the same for everyone.
  const modeWeek = useModeWeekRun("blacktop");
  const week = modeWeek?.week ?? null;
  const DIFFICULTY = week?.cpu ?? parseDifficulty(params.get("diff"), DEFAULT_DIFFICULTY);
  const { draft, setDraft, bid, pass, place } = useModeDraft(null);
  const origin = useGameOrigin();
  const initRef = useRef(false);

  // 3v3: six players from the pool (three per team), $15 each.
  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;
    const requested = week?.pool ?? params.get("category");
    const poolId = requested && isValidPoolId(requested) ? requested : pickRandomPool(BLACKTOP_POOL_SIZE);
    seedBrowserGame(week?.seed ?? `blacktop-${Date.now()}`);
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
  }, [week, params, router, setDraft, DIFFICULTY]);

  const done = draft?.phase === "done";
  const series = useMemo(
    () => (draft && done ? simulateBlacktopSeries(draft.userRoster, draft.cpuRoster, draft.category) : null),
    [draft, done],
  );

  if (!draft) {
    return (
      <CenteredMessage busy fullScreen>
        Setting up the court…
      </CenteredMessage>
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
          modeWeek={modeWeek}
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
          onRunItBack={() => router.push(rerunUrl(draft.category))}
          onNewPool={() => router.push(rerunUrl(null))}
        />
      }
    />
  );
}
