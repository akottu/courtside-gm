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
import { MIN_RANDOM_POOL, pickRandomPool } from "@/domain/players/randomPool";
import { useOwnedPools } from "@/hooks/OwnedPools";
import { random, seedBrowserGame } from "@/domain/rng";
import { simulateSeries, teamStrength } from "@/domain/simulation/simulation";
import { useModeDraft } from "@/hooks/useModeDraft";
import { useModeWeekRun } from "@/hooks/useModeOfTheWeek";
import PageSkeleton from "@/components/ui/PageSkeleton";
import NewGamePerUrl from "@/components/draft/NewGamePerUrl";
import CenteredMessage from "@/components/ui/CenteredMessage";

const FULL_BUDGET = 25;
const DEFAULT_DIFFICULTY: CpuDifficulty = "starter";

/** Saved at every step, so a refresh picks the game up where it was (src/data/activeGame). */
const GAME = { mode: "deficit", label: "Deficit" };

export default function DeficitPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NewGamePerUrl>
        <DeficitInner />
      </NewGamePerUrl>
    </Suspense>
  );
}

function DeficitInner() {
  const canPlay = useOwnedPools();
  const router = useRouter();
  const params = useSearchParams();
  // Custom games vs a CPU pass ?category= and ?diff=; random and Starter otherwise.
  // The Weekly Mode (?week=): its pool and CPU level; each try draws its own players.
  const modeWeek = useModeWeekRun("deficit");
  const week = modeWeek?.week ?? null;
  const DIFFICULTY = week?.cpu ?? parseDifficulty(params.get("diff"), DEFAULT_DIFFICULTY);
  const { draft, setDraft, bid, pass, place, resume } = useModeDraft(null, undefined, GAME);
  const origin = useGameOrigin();
  // Each side's starting money: a coin flip picks who starts short.
  const budgets = useRef({ user: FULL_BUDGET, cpu: FULL_BUDGET });
  const initRef = useRef(false);

  // Random pool; a coin flip picks the side that starts with a random $10-20
  // against the other's $25. Set up after mount so the server render and the
  // first client render agree.
  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;
    const saved = resume();
    if (saved) {
      setDraft(saved.draft);
      return;
    }
    seedBrowserGame(week ? `${week.seed}-${Date.now()}` : `deficit-${Date.now()}`);
    const requested = week?.pool ?? params.get("category");
    const poolId = requested && isValidPoolId(requested) ? requested : pickRandomPool(MIN_RANDOM_POOL, canPlay);
    const short = 10 + Math.floor(random("deficit-budget") * 11);
    const userShort = random("deficit-side") < 0.5;
    budgets.current = { user: userShort ? short : FULL_BUDGET, cpu: userShort ? FULL_BUDGET : short };
    setDraft(
      createModeDraft({
        category: poolId,
        pool: drawPool(poolId),
        difficulty: DIFFICULTY,
        userBudget: budgets.current.user,
        cpuBudget: budgets.current.cpu,
        mode: "deficit",
      }),
    );
  }, [canPlay, week, setDraft, params, DIFFICULTY, resume]);

  const done = draft?.phase === "done";
  const series = useMemo(
    () =>
      draft && done
        ? simulateSeries(draft.userRoster, draft.cpuRoster, draft.category, `deficit-${draft.category}`)
        : null,
    [draft, done],
  );

  if (!draft) {
    return (
      <CenteredMessage busy fullScreen>
        Setting up the deficit…
      </CenteredMessage>
    );
  }

  const { user: userStart, cpu: cpuStart } = budgets.current;
  const userShort = userStart < cpuStart;
  const gap = Math.abs(cpuStart - userStart);
  const banner = (
    <div className="rounded-xl border border-amber-400/20 bg-amber-400/5 px-4 py-2.5 text-center text-xs text-amber-200">
      <Icon name={userShort ? "trending_down" : "trending_up"} /> You start with{" "}
      <span className={`font-money font-bold ${userShort ? "font-money text-red-400" : "text-emerald-400"}`}>
        ${userStart}
      </span>{" "}
      vs the CPU&rsquo;s <span className="font-money font-bold text-neutral-300">${cpuStart}</span> &mdash;{" "}
      <span className={`font-bold ${userShort ? "text-red-400" : "text-emerald-400"}`}>
        {userShort ? `$${gap} short` : `$${gap} ahead`}
      </span>
    </div>
  );

  if (!done || !series) {
    return (
      <DraftBoard
        draft={draft}
        categoryName={
          <>
            <IconText text="📉 Deficit · " />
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
        userShort
          ? won
            ? `UNDERDOG WINS ${series.userWins}-${series.cpuWins}!`
            : `DEFICIT TOO DEEP ${series.userWins}-${series.cpuWins}`
          : won
            ? `HELD ON ${series.userWins}-${series.cpuWins}`
            : `UPSET BY THE CPU ${series.userWins}-${series.cpuWins}`
      }
      status={banner}
      save={
        <ModeSaveIndicator
          modeWeek={modeWeek}
          difficulty={DIFFICULTY}
          params={{
            mode: "deficit",
            category: draft.category,
            userRoster: serializeModeRoster(draft.userRoster, labels),
            cpuRoster: serializeModeRoster(draft.cpuRoster, labels),
            userAvgRating: userStrength,
            cpuAvgRating: cpuStrength,
            seriesResult: `${Math.max(series.userWins, series.cpuWins)}-${Math.min(series.userWins, series.cpuWins)}`,
            userWon: won,
            // Saved as $25 plus your edge, so it's below 25 when you started short
            // and above when the CPU did (src/server/cpuRating reads the gap from it).
            startBudget: FULL_BUDGET + userStart - cpuStart,
            draftHistory: historyOf(draft.history),
            seriesLog: seriesLogOf(series),
          }}
        />
      }
      actions={
        <ResultActions origin={origin} mode="deficit" onRunItBack={() => router.push(rerunUrl(draft.category))} />
      }
    />
  );
}
