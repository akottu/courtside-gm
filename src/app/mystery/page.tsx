"use client";

import { IconText } from "@/components/ui/Icon";
import { PoolLabel } from "@/components/ui/TeamBadge";
import Icon from "@/components/ui/Icon";
import { parseDifficulty, type CpuDifficulty } from "@/domain/cpu/cpu";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import DraftBoard from "@/components/draft/DraftBoard";
import ModeResults, { ResultActions } from "@/components/draft/ModeResults";
import { rerunUrl, useGameOrigin } from "@/hooks/gameOrigin";
import ModeSaveIndicator from "@/components/results/ModeSaveIndicator";
import MysteryCard, { HintShop } from "@/components/draft/MysteryCard";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { createModeDraft, rulesOf } from "@/domain/draft/draft";
import { historyOf, serializeModeRoster, seriesLogOf } from "@/domain/modes/modeRecord";
import { drawPool, isValidPoolId } from "@/domain/players/pools";
import { MIN_RANDOM_POOL, pickRandomPool } from "@/domain/players/randomPool";
import { useOwnedPools } from "@/hooks/OwnedPools";
import { seedBrowserGame } from "@/domain/rng";
import { simulateSeries, teamStrength } from "@/domain/simulation/simulation";
import { HINT_COSTS, revealAll, type HintType } from "@/domain/modes/mystery";
import { hintSpend } from "@/domain/cpu/mysteryBrain";
import { useModeDraft } from "@/hooks/useModeDraft";
import { useModeWeekRun } from "@/hooks/useModeOfTheWeek";
import PageSkeleton from "@/components/ui/PageSkeleton";
import NewGamePerUrl from "@/components/draft/NewGamePerUrl";
import CenteredMessage from "@/components/ui/CenteredMessage";

/** Saved at every step, so a refresh picks the game up where it was (src/data/activeGame). */
const GAME = { mode: "mystery", label: "Mystery" };

export default function MysteryPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NewGamePerUrl>
        <MysteryInner />
      </NewGamePerUrl>
    </Suspense>
  );
}

const DEFAULT_DIFFICULTY: CpuDifficulty = "starter";

type Hints = Record<HintType, boolean>;
const NO_HINTS: Hints = { position: false, era: false, team: false, tier: false, rating: false };

function MysteryInner() {
  const canPlay = useOwnedPools();
  const router = useRouter();
  const params = useSearchParams();
  // Custom games vs a CPU pass ?diff=; the mode's own default otherwise.
  // The Weekly Mode (?week=): its pool and CPU level; each try draws its own players.
  const modeWeek = useModeWeekRun("mystery");
  const week = modeWeek?.week ?? null;
  const DIFFICULTY = week?.cpu ?? parseDifficulty(params.get("diff"), DEFAULT_DIFFICULTY);
  const [hints, setHints] = useState<Hints>(NO_HINTS);
  const [hintsSpent, setHintsSpent] = useState(0);
  // The hints bought are saved with the draft (their cost is already off the budget).
  const { draft, setDraft, bid, pass, place, resume } = useModeDraft(null, undefined, GAME, { hints, hintsSpent });
  const origin = useGameOrigin();
  /** A resumed game's hints for the player up: kept when he first shows (not wiped as a new player). */
  const resumedHints = useRef<Hints | null>(null);
  const initRef = useRef(false);

  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;
    const saved = resume();
    if (saved) {
      const extra = saved.extra as { hints?: Hints; hintsSpent?: number } | undefined;
      resumedHints.current = extra?.hints ?? null;
      setHints(extra?.hints ?? NO_HINTS);
      setHintsSpent(extra?.hintsSpent ?? 0);
      setDraft(saved.draft);
      return;
    }
    const requested = week?.pool ?? params.get("category");
    const poolId = requested && isValidPoolId(requested) ? requested : pickRandomPool(MIN_RANDOM_POOL, canPlay);
    seedBrowserGame(week ? `${week.seed}-${Date.now()}` : `mystery-${Date.now()}`);
    const pool = drawPool(poolId);
    if (pool.length < 10) {
      router.replace("/");
      return;
    }
    // mode: the CPU only knows what a person would, plus the hints it buys (src/domain/cpu/mysteryBrain).
    setDraft(createModeDraft({ category: poolId, pool, difficulty: DIFFICULTY, mode: "mystery" }));
  }, [canPlay, week, params, router, setDraft, DIFFICULTY, resume]);

  // Hints belong to the player up for bid: a new player starts with none.
  const currentId = draft?.currentPlayer?.id;
  useEffect(() => {
    if (currentId === undefined) return;
    const kept = resumedHints.current;
    resumedHints.current = null;
    setHints(kept ?? NO_HINTS);
  }, [currentId]);

  const buyHint = useCallback(
    (hint: HintType) => {
      const cost = HINT_COSTS[hint];
      if (!draft || draft.phase !== "bidding" || hints[hint] || draft.userBudget < cost) return;
      setHints((h) => ({ ...h, [hint]: true }));
      setHintsSpent((s) => s + cost);
      setDraft((d) => (d ? { ...d, userBudget: d.userBudget - cost } : d));
    },
    [draft, hints, setDraft],
  );

  const done = draft?.phase === "done";
  const cpuHintSpend = draft ? hintSpend(draft, "cpu") : 0;
  const series = useMemo(
    () =>
      draft && done ? simulateSeries(draft.userRoster, draft.cpuRoster, draft.category, `mys-${draft.category}`) : null,
    [draft, done],
  );

  if (!draft) {
    return (
      <CenteredMessage busy fullScreen>
        Shuffling the mystery deck…
      </CenteredMessage>
    );
  }

  if (!done || !series) {
    return (
      <DraftBoard
        draft={draft}
        categoryName={
          <>
            <IconText text="🔍 Mystery · " />
            <PoolLabel id={draft.category} />
          </>
        }
        onBid={bid}
        onPass={pass}
        onPlace={place}
        renderBiddingCard={(player) => <MysteryCard revealed={revealAll(player, hints)} />}
        belowCard={
          <>
            <HintShop bought={hints} budget={draft.userBudget} spent={hintsSpent} onBuy={buyHint} />
            {cpuHintSpend > 0 && (
              <p className="mt-2 text-center text-xs text-neutral-500">
                The CPU has spent ${cpuHintSpend} on hints of its own
              </p>
            )}
          </>
        }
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
      status={
        <div className="rounded-xl border border-amber-400/20 bg-amber-400/5 text-amber-200 px-4 py-2.5 text-center text-xs ">
          <Icon name="help" /> Mystery Draft · <PoolLabel id={draft.category} /> · you spent{" "}
          <span className="font-money font-bold">${hintsSpent}</span> on hints, the CPU{" "}
          <span className="font-money font-bold">${cpuHintSpend}</span>
        </div>
      }
      save={
        <ModeSaveIndicator
          modeWeek={modeWeek}
          difficulty={DIFFICULTY}
          params={{
            mode: "mystery",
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
        <ResultActions origin={origin} mode="mystery" onRunItBack={() => router.push(rerunUrl(draft.category))} />
      }
    />
  );
}
