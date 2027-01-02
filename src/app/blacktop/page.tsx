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
import { useOwnedPools } from "@/hooks/OwnedPools";
import { random, seedBrowserGame } from "@/domain/rng";
import { useModeDraft } from "@/hooks/useModeDraft";
import { useModeWeekRun } from "@/hooks/useModeOfTheWeek";
import PageSkeleton from "@/components/ui/PageSkeleton";
import NewGamePerUrl from "@/components/draft/NewGamePerUrl";
import CenteredMessage from "@/components/ui/CenteredMessage";

/** Saved at every step, so a refresh picks the game up where it was (src/data/activeGame). */
const GAME = { mode: "blacktop", label: "Blacktop" };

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
  const canPlay = useOwnedPools();
  const router = useRouter();
  const params = useSearchParams();
  // Custom games vs a CPU pass ?diff=; the mode's own default otherwise.
  // The Daily Mode (?week=): its pool and CPU level; each try draws its own players.
  const modeWeek = useModeWeekRun("blacktop");
  const week = modeWeek?.week ?? null;
  const DIFFICULTY = week?.cpu ?? parseDifficulty(params.get("diff"), DEFAULT_DIFFICULTY);
  const { draft, setDraft, bid, pass, place, resume } = useModeDraft(null, undefined, GAME);
  const origin = useGameOrigin();
  const initRef = useRef(false);

  // 3v3: six players from the pool (three per team), $15 each.
  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;
    const saved = resume();
    if (saved) {
      setDraft(saved.draft);
      return;
    }
    const requested = week?.pool ?? params.get("category");
    const poolId = requested && isValidPoolId(requested) ? requested : pickRandomPool(BLACKTOP_POOL_SIZE, canPlay);
    seedBrowserGame(week ? `${week.seed}-${Date.now()}` : `blacktop-${Date.now()}`);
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
  }, [canPlay, week, params, router, setDraft, DIFFICULTY, resume]);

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
      // Not a best-of-7 (NO_SERIES_ODDS_MODES, domain/simulation/goingIn.ts): no odds going in.
      odds={null}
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
        <ResultActions origin={origin} mode="blacktop" onRunItBack={() => router.push(rerunUrl(draft.category))} />
      }
    />
  );
}
