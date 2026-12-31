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
import LuxuryTaxMeter from "@/components/draft/LuxuryTaxMeter";
import { LUX_HARD_CAP, LUX_SOFT_CAP, luxuryTaxes } from "@/domain/modes/luxuryTax";

const DEFAULT_DIFFICULTY: CpuDifficulty = "starter";

/** Saved at every step, so a refresh picks the game up where it was (src/data/activeGame). */
const GAME = { mode: "luxury-tax", label: "Luxury Tax" };

export default function LuxuryTaxPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NewGamePerUrl>
        <LuxuryTaxInner />
      </NewGamePerUrl>
    </Suspense>
  );
}

/**
 * Luxury Tax: the standard 5-man draft with a soft cap. Each side can spend
 * up to $50, but every dollar past $25 costs power, more each time
 * (src/domain/modes/luxuryTax). The tax comes off the series' team scores.
 */
function LuxuryTaxInner() {
  const canPlay = useOwnedPools();
  const router = useRouter();
  const params = useSearchParams();
  // Custom games vs a CPU pass ?category= and ?diff=; random and Starter otherwise.
  // The Weekly Mode (?week=): its pool and CPU level; each try draws its own players.
  const modeWeek = useModeWeekRun("luxury-tax");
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
    seedBrowserGame(week ? `${week.seed}-${Date.now()}` : `luxury-tax-${Date.now()}`);
    const requested = week?.pool ?? params.get("category");
    const poolId = requested && isValidPoolId(requested) ? requested : pickRandomPool(MIN_RANDOM_POOL, canPlay);
    setDraft({
      ...createModeDraft({
        category: poolId,
        pool: drawPool(poolId),
        difficulty: DIFFICULTY,
        userBudget: LUX_HARD_CAP,
        cpuBudget: LUX_HARD_CAP,
        economyBudget: LUX_SOFT_CAP,
        mode: "luxury-tax",
      }),
      luxuryTax: true,
    });
  }, [canPlay, week, setDraft, params, DIFFICULTY, resume]);

  const done = draft?.phase === "done";
  const taxes = useMemo(() => (draft ? luxuryTaxes(draft) : { user: 0, cpu: 0 }), [draft]);
  const series = useMemo(
    () =>
      draft && done
        ? simulateSeries(draft.userRoster, draft.cpuRoster, draft.category, `luxury-tax-${draft.category}`, {
            adjust: { user: -taxes.user, cpu: -taxes.cpu },
          })
        : null,
    [draft, done, taxes],
  );

  if (!draft) {
    return (
      <CenteredMessage busy fullScreen>
        Setting up the auction…
      </CenteredMessage>
    );
  }

  const banner = <LuxuryTaxMeter draft={draft} />;

  if (!done || !series) {
    return (
      <DraftBoard
        draft={draft}
        categoryName={
          <>
            <IconText text="💎 Luxury Tax · " />
            <PoolLabel id={draft.category} />
          </>
        }
        onBid={bid}
        onPass={pass}
        onPlace={place}
        top={banner}
      />
    );
  }

  // Team scores after the tax, as the series played them.
  const userStrength = teamStrength(draft.userRoster) + chemistryBoost(draft.userRoster, draft.category) - taxes.user;
  const cpuStrength = teamStrength(draft.cpuRoster) + chemistryBoost(draft.cpuRoster, draft.category) - taxes.cpu;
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
            mode: "luxury-tax",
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
        <ResultActions origin={origin} mode="luxury-tax" onRunItBack={() => router.push(rerunUrl(draft.category))} />
      }
    />
  );
}
