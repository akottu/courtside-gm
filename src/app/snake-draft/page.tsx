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
import { SNAKE_POOL_SIZE, snakeBoard, startSnakeDraft } from "@/domain/modes/snakeDraft";
import { drawPool, getPool, isValidPoolId, poolSize } from "@/domain/players/pools";
import { pickRandomPool } from "@/domain/players/randomPool";
import { useOwnedPools } from "@/hooks/OwnedPools";
import { random, seedBrowserGame } from "@/domain/rng";
import { simulateSeries } from "@/domain/simulation/simulation";
import { useModeDraft } from "@/hooks/useModeDraft";
import { useModeWeekRun } from "@/hooks/useModeOfTheWeek";
import PageSkeleton from "@/components/ui/PageSkeleton";
import NewGamePerUrl from "@/components/draft/NewGamePerUrl";
import CenteredMessage from "@/components/ui/CenteredMessage";

const DEFAULT_DIFFICULTY: CpuDifficulty = "starter";

/** Saved at every step, so a refresh picks the game up where it was (src/data/activeGame). */
const GAME = { mode: "snake-draft", label: "Snake Draft" };

export default function SnakeDraftPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NewGamePerUrl>
        <SnakeDraftInner />
      </NewGamePerUrl>
    </Suspense>
  );
}

/**
 * Snake Draft: no money. Twelve players on the board, a coin flip for the
 * first pick, then you and the CPU take turns 1-2-2-2-2-1 until you each have
 * five (src/domain/modes/snakeDraft). Then a normal best-of-7.
 */
function SnakeDraftInner() {
  const canPlay = useOwnedPools();
  const router = useRouter();
  const params = useSearchParams();
  // Custom games vs a CPU pass ?category= and ?diff=; random and Starter otherwise.
  // The Weekly Mode (?week=): its pool and CPU level; each try draws its own players.
  const modeWeek = useModeWeekRun("snake-draft");
  const week = modeWeek?.week ?? null;
  const DIFFICULTY = week?.cpu ?? parseDifficulty(params.get("diff"), DEFAULT_DIFFICULTY);
  const { draft, setDraft, place, nominate, resume } = useModeDraft(null, undefined, GAME);
  const origin = useGameOrigin();
  const initRef = useRef(false);

  // Set up after mount so the server render and the first client render agree.
  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;
    const saved = resume();
    if (saved) {
      setDraft(saved.draft);
      return;
    }
    seedBrowserGame(week ? `${week.seed}-${Date.now()}` : `snake-draft-${Date.now()}`);
    const requested = week?.pool ?? params.get("category");
    const poolId =
      requested && isValidPoolId(requested) && poolSize(requested) >= SNAKE_POOL_SIZE
        ? requested
        : pickRandomPool(SNAKE_POOL_SIZE, canPlay);
    const fresh = createModeDraft({
      category: poolId,
      pool: snakeBoard(drawPool(poolId), getPool(poolId)),
      difficulty: DIFFICULTY,
      mode: "snake-draft",
    });
    setDraft(startSnakeDraft(fresh, random("snake-first") < 0.5 ? "user" : "cpu"));
  }, [canPlay, week, setDraft, params, DIFFICULTY, resume]);

  const done = draft?.phase === "done";
  const series = useMemo(
    () =>
      draft && done
        ? simulateSeries(draft.userRoster, draft.cpuRoster, draft.category, `snake-draft-${draft.category}`)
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
            <IconText text="🐍 Snake Draft · " />
            <PoolLabel id={draft.category} />
          </>
        }
        // Nobody bids in a snake draft.
        onBid={() => {}}
        onPass={() => {}}
        onPlace={place}
        onNominate={nominate}
        modeId="snake-draft"
      />
    );
  }

  const userStrength = modeStrength("snake-draft", draft.userRoster, draft.category);
  const cpuStrength = modeStrength("snake-draft", draft.cpuRoster, draft.category);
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
            mode: "snake-draft",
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
        <ResultActions origin={origin} mode="snake-draft" onRunItBack={() => router.push(rerunUrl(draft.category))} />
      }
    />
  );
}
