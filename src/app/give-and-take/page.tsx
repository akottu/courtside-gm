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
import { rulesOf } from "@/domain/draft/draft";
import { historyOf, serializeModeRoster, seriesLogOf } from "@/domain/modes/modeRecord";
import { createGiveTakeDraft, giveTakePairOf, GIVE_TAKE_MODE, GIVE_TAKE_PAIRS } from "@/domain/modes/giveAndTake";
import { isValidPoolId, poolSize } from "@/domain/players/pools";
import { pickRandomPool } from "@/domain/players/randomPool";
import { useOwnedPools } from "@/hooks/OwnedPools";
import { seedBrowserGame } from "@/domain/rng";
import { simulateSeries, teamStrength } from "@/domain/simulation/simulation";
import { useModeDraft } from "@/hooks/useModeDraft";
import { useModeWeekRun } from "@/hooks/useModeOfTheWeek";
import PageSkeleton from "@/components/ui/PageSkeleton";
import NewGamePerUrl from "@/components/draft/NewGamePerUrl";
import CenteredMessage from "@/components/ui/CenteredMessage";
import PlayerCard from "@/components/draft/PlayerCard";
import GiveTakePairCard from "@/components/draft/GiveTakePairCard";
import GiveTakeBoard from "@/components/draft/GiveTakeBoard";

const DEFAULT_DIFFICULTY: CpuDifficulty = "starter";
/** Five pairs need ten different players. */
const PLAYERS_NEEDED = GIVE_TAKE_PAIRS * 2;

/** Saved at every step, so a refresh picks the game up where it was (src/data/activeGame). */
const GAME = { mode: GIVE_TAKE_MODE, label: "Give and Take" };

export default function GiveAndTakePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NewGamePerUrl>
        <GiveAndTakeInner />
      </NewGamePerUrl>
    </Suspense>
  );
}

/**
 * Give and Take: five pairs, one per position, in a random order. Win a
 * pair's bid and you get its better player; the other one goes to the CPU.
 * Lose it and it's the other way round (src/domain/modes/giveAndTake).
 */
function GiveAndTakeInner() {
  const canPlay = useOwnedPools();
  const router = useRouter();
  const params = useSearchParams();
  // Custom games vs a CPU pass ?category= and ?diff=; random and Starter otherwise.
  // The Weekly Mode (?week=): its pool and CPU level; each try draws its own players.
  const modeWeek = useModeWeekRun(GIVE_TAKE_MODE);
  const week = modeWeek?.week ?? null;
  const DIFFICULTY = week?.cpu ?? parseDifficulty(params.get("diff"), DEFAULT_DIFFICULTY);
  const { draft, setDraft, bid, pass, place, resume } = useModeDraft(null, undefined, GAME);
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
    seedBrowserGame(week ? `${week.seed}-${Date.now()}` : `give-and-take-${Date.now()}`);
    const requested = week?.pool ?? params.get("category");
    const poolId =
      requested && isValidPoolId(requested) && poolSize(requested) >= PLAYERS_NEEDED
        ? requested
        : pickRandomPool(PLAYERS_NEEDED, canPlay);
    setDraft(createGiveTakeDraft(poolId, DIFFICULTY));
  }, [canPlay, week, setDraft, params, DIFFICULTY, resume]);

  const done = draft?.phase === "done";
  const series = useMemo(
    () =>
      draft && done
        ? simulateSeries(draft.userRoster, draft.cpuRoster, draft.category, `give-and-take-${draft.category}`)
        : null,
    [draft, done],
  );

  if (!draft) {
    return (
      <CenteredMessage busy fullScreen>
        Setting up the pairs…
      </CenteredMessage>
    );
  }

  if (!done || !series) {
    return (
      <DraftBoard
        draft={draft}
        renderBiddingCard={(standIn) => {
          const pair = giveTakePairOf(draft, standIn.id);
          return pair ? <GiveTakePairCard pair={pair} /> : <PlayerCard player={standIn} showRating size="md" />;
        }}
        categoryName={
          <>
            <IconText text="⚖️ Give and Take · " />
            <PoolLabel id={draft.category} />
          </>
        }
        onBid={bid}
        onPass={pass}
        onPlace={place}
        belowCard={<GiveTakeBoard draft={draft} />}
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
            mode: GIVE_TAKE_MODE,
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
          mode={GIVE_TAKE_MODE}
          onRunItBack={() => router.push(rerunUrl(draft.category))}
        />
      }
    />
  );
}
