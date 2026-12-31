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
import { chemistryBoost } from "@/domain/draft/chemistry";
import { createModeDraft, rulesOf } from "@/domain/draft/draft";
import { historyOf, serializeModeRoster, seriesLogOf } from "@/domain/modes/modeRecord";
import { drawPool, isValidPoolId } from "@/domain/players/pools";
import { MIN_RANDOM_POOL, pickRandomPool } from "@/domain/players/randomPool";
import { useOwnedPools } from "@/hooks/OwnedPools";
import { seedBrowserGame } from "@/domain/rng";
import { simulateSeries, teamStrength } from "@/domain/simulation/simulation";
import { useModeDraft } from "@/hooks/useModeDraft";
import { useModeWeekRun } from "@/hooks/useModeOfTheWeek";
import PageSkeleton from "@/components/ui/PageSkeleton";
import NewGamePerUrl from "@/components/draft/NewGamePerUrl";
import CenteredMessage from "@/components/ui/CenteredMessage";
import BiddingWarPanel from "@/components/draft/BiddingWarPanel";
import { useBiddingWar } from "@/hooks/useBiddingWar";
import { advanceAfterReveal, awardNextFreePlayer } from "@/domain/draft/draft";
import type { DraftSteps } from "@/hooks/useModeDraft";

const DEFAULT_DIFFICULTY: CpuDifficulty = "starter";

// The auction replaces blind bids: a sealed bid (the hook's automatic $0 when
// you're out of money) changes nothing; the reveal and free transfers run as usual.
const WAR_STEPS: DraftSteps = {
  act: (d) => d,
  advance: (d) => (d.phase === "auto-awarding" ? awardNextFreePlayer(d) : advanceAfterReveal(d)),
};

/** Saved at every step, so a refresh picks the game up where it was (src/data/activeGame). */
const GAME = { mode: "bidding-war", label: "Bidding War" };

export default function BiddingWarPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NewGamePerUrl>
        <BiddingWarInner />
      </NewGamePerUrl>
    </Suspense>
  );
}

/**
 * Bidding War: the standard 5-man draft, but each player is an open auction
 * against the CPU: you take turns raising $1 on a short clock until one of you
 * drops out (src/domain/modes/biddingWar).
 */
function BiddingWarInner() {
  const canPlay = useOwnedPools();
  const router = useRouter();
  const params = useSearchParams();
  // Custom games vs a CPU pass ?category= and ?diff=; random and Starter otherwise.
  // The Weekly Mode (?week=): its pool and CPU level; each try draws its own players.
  const modeWeek = useModeWeekRun("bidding-war");
  const week = modeWeek?.week ?? null;
  const DIFFICULTY = week?.cpu ?? parseDifficulty(params.get("diff"), DEFAULT_DIFFICULTY);
  const { draft, setDraft, bid, pass, place, resume } = useModeDraft(null, WAR_STEPS, GAME);
  const war = useBiddingWar(draft, setDraft);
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
    seedBrowserGame(week ? `${week.seed}-${Date.now()}` : `bidding-war-${Date.now()}`);
    const requested = week?.pool ?? params.get("category");
    const poolId = requested && isValidPoolId(requested) ? requested : pickRandomPool(MIN_RANDOM_POOL, canPlay);
    setDraft({
      ...createModeDraft({
        category: poolId,
        pool: drawPool(poolId),
        difficulty: DIFFICULTY,
        mode: "bidding-war",
      }),
    });
  }, [canPlay, week, setDraft, params, DIFFICULTY, resume]);

  const done = draft?.phase === "done";
  const series = useMemo(
    () =>
      draft && done
        ? simulateSeries(draft.userRoster, draft.cpuRoster, draft.category, `bidding-war-${draft.category}`)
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

  if (!done || !series) {
    return (
      <DraftBoard
        draft={draft}
        categoryName={
          <>
            <IconText text="🔨 Bidding War · " />
            <PoolLabel id={draft.category} />
          </>
        }
        onBid={bid}
        onPass={pass}
        onPlace={place}
        bidControls={<BiddingWarPanel draft={draft} deadline={war.deadline} onRaise={war.raise} onDrop={war.drop} />}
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
      save={
        <ModeSaveIndicator
          modeWeek={modeWeek}
          difficulty={DIFFICULTY}
          params={{
            mode: "bidding-war",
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
        <ResultActions origin={origin} mode="bidding-war" onRunItBack={() => router.push(rerunUrl(draft.category))} />
      }
    />
  );
}
