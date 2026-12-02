"use client";

import Icon, { IconText } from "@/components/ui/Icon";
import { PoolLabel } from "@/components/ui/TeamBadge";
import PlayerSilhouette from "@/components/ui/PlayerSilhouette";
import SealedListForm from "@/components/draft/SealedListForm";
import ModeResults, { ResultActions } from "@/components/draft/ModeResults";
import ModeSaveIndicator from "@/components/results/ModeSaveIndicator";
import { PageMain } from "@/components/ui";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { parseDifficulty, type CpuDifficulty } from "@/domain/cpu/cpu";
import { brainSealedList } from "@/domain/cpu/cpuBrain";
import { createModeDraft, rulesOf, type DraftState, type HistoryEntry } from "@/domain/draft/draft";
import { rerunUrl, useGameOrigin } from "@/hooks/gameOrigin";
import { historyOf, serializeModeRoster, seriesLogOf } from "@/domain/modes/modeRecord";
import { drawPool, isValidPoolId } from "@/domain/players/pools";
import { sealedPoolOf, type SealedBid } from "@/domain/pvp/pvp";
import { resolveSealed } from "@/domain/pvp/pvpEngine";
import { pickRandomPool } from "@/domain/players/randomPool";
import { seedBrowserGame } from "@/domain/rng";
import { simulateSeries, teamStrength } from "@/domain/simulation/simulation";
import PageSkeleton from "@/components/ui/PageSkeleton";
import NewGamePerUrl from "@/components/draft/NewGamePerUrl";
import CenteredMessage from "@/components/ui/CenteredMessage";
import { jerseyNumber } from "@/domain/types";

const DEFAULT_DIFFICULTY: CpuDifficulty = "starter";
/** How long each pick shows while the lists play out. */
const STEP_MS = 1100;

export default function SealedListPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NewGamePerUrl>
        <SealedListInner />
      </NewGamePerUrl>
    </Suspense>
  );
}

/**
 * Sealed List: the standard 5-man, $25 draft, but you hand in a bid (or a
 * pass) on every player before it starts, and so does the CPU. Then the two
 * lists play out pick by pick: players come up top to bottom, the higher bid
 * wins, and a bid you can no longer afford by then is dropped.
 */
function SealedListInner() {
  const router = useRouter();
  const params = useSearchParams();
  const DIFFICULTY = parseDifficulty(params.get("diff"), DEFAULT_DIFFICULTY);
  const origin = useGameOrigin();
  const [start, setStart] = useState<DraftState | null>(null);
  const [final, setFinal] = useState<DraftState | null>(null);
  const [shown, setShown] = useState(0);
  const initRef = useRef(false);

  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;
    seedBrowserGame(`sealed-list-${Date.now()}`);
    const requested = params.get("category");
    const poolId = requested && isValidPoolId(requested) ? requested : pickRandomPool();
    setStart(
      createModeDraft({ category: poolId, pool: drawPool(poolId), difficulty: DIFFICULTY, mode: "sealed-list" }),
    );
  }, [params, DIFFICULTY]);

  const pool = useMemo(() => (start ? sealedPoolOf(start) : []), [start]);

  function lockIn(list: SealedBid[]) {
    if (!start) return;
    // The CPU's whole list, written before it sees yours (src/domain/cpu/cpuBrain).
    const cpuList: SealedBid[] = brainSealedList({ ...start, humans: [] }, DIFFICULTY, resolveSealed);
    setFinal(resolveSealed(start, list, cpuList));
    setShown(0);
  }

  // Play the lists out one pick at a time.
  const total = final?.history.length ?? 0;
  const playing = final !== null && shown < total;
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => setShown((n) => n + 1), STEP_MS);
    return () => clearTimeout(t);
  }, [playing, shown]);

  const done = final !== null && !playing && final.phase === "done";
  const series = useMemo(
    () =>
      final && done
        ? simulateSeries(final.userRoster, final.cpuRoster, final.category, `sealed-${final.category}`)
        : null,
    [final, done],
  );

  if (!start) {
    return (
      <CenteredMessage busy fullScreen>
        Setting up the draft…
      </CenteredMessage>
    );
  }

  const banner = (
    <div className="rounded-xl border border-violet-400/20 bg-violet-400/5 px-4 py-2.5 text-center text-xs text-violet-200">
      <Icon name="edit_note" /> Bid on everyone before it starts. The CPU hands in a list too, then they play out top to
      bottom.
    </div>
  );

  if (!final) {
    return (
      <PageMain className="max-w-[760px]">
        <header className="flex flex-col gap-1">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-violet-300">
            <IconText text="📝 Sealed List" />
          </p>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-white">
            <PoolLabel id={start.category} />
          </h1>
        </header>
        {banner}
        <SealedListForm pool={pool} opponent="the CPU" busy={false} submitted={null} onSubmit={lockIn} />
      </PageMain>
    );
  }

  if (!done || !series) {
    const steps = final.history.slice(0, shown);
    const tally = (side: "user" | "cpu") => {
      const won = steps.filter((h) => h.winner === side);
      return { players: won.length, spent: won.reduce((t, h) => t + h.amountPaid, 0) };
    };
    return (
      <PageMain className="max-w-[760px]">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-violet-300">
              <IconText text="📝 Sealed List · playing out" />
            </p>
            <h1 className="mt-1 text-2xl font-extrabold text-white">
              Pick {shown} of {total}
            </h1>
            <p className="mt-1 text-sm text-neutral-400">
              You {tally("user").players}/5 &middot; ${25 - tally("user").spent} left{"  "}&middot;{"  "}CPU{" "}
              {tally("cpu").players}/5 &middot; ${25 - tally("cpu").spent} left
            </p>
          </div>
          <button
            onClick={() => setShown(total)}
            className="min-h-11 rounded-xl border border-neutral-700 px-4 text-sm font-semibold text-neutral-200 hover:border-neutral-500"
          >
            Skip to the result
          </button>
        </header>
        <ol className="flex flex-col-reverse gap-1.5">
          {steps.map((h, i) => (
            <PickRow key={i} h={h} latest={i === steps.length - 1} />
          ))}
        </ol>
      </PageMain>
    );
  }

  const userStrength = teamStrength(final.userRoster) + chemistryBoost(final.userRoster, final.category);
  const cpuStrength = teamStrength(final.cpuRoster) + chemistryBoost(final.cpuRoster, final.category);
  const labels = rulesOf(final).slotLabels as string[];
  const won = series.winner === "user";

  return (
    <ModeResults
      draft={final}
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
          difficulty={DIFFICULTY}
          params={{
            mode: "sealed-list",
            category: final.category,
            userRoster: serializeModeRoster(final.userRoster, labels),
            cpuRoster: serializeModeRoster(final.cpuRoster, labels),
            userAvgRating: userStrength,
            cpuAvgRating: cpuStrength,
            seriesResult: `${Math.max(series.userWins, series.cpuWins)}-${Math.min(series.userWins, series.cpuWins)}`,
            userWon: won,
            draftHistory: historyOf(final.history),
            seriesLog: seriesLogOf(series),
          }}
        />
      }
      actions={
        <ResultActions
          origin={origin}
          onRunItBack={() => router.push(rerunUrl(final.category))}
          onNewPool={() => router.push(rerunUrl(null))}
        />
      }
    />
  );
}

/** One resolved pick: both listed bids and who got him. */
function PickRow({ h, latest }: { h: HistoryEntry & { userDropped?: number; cpuDropped?: number }; latest: boolean }) {
  const bid = (passed: boolean, amount: number, dropped?: number) =>
    dropped !== undefined ? `$${dropped} dropped` : passed ? "Pass" : `$${amount}`;
  const outcome = h.autoAwarded
    ? `${h.winner === "user" ? "You get him" : "CPU gets him"} free`
    : h.winner === "user"
      ? `You win him for $${h.amountPaid}${h.coinFlip ? " (coin flip)" : ""}`
      : h.winner === "cpu"
        ? `CPU wins him for $${h.amountPaid}${h.coinFlip ? " (coin flip)" : ""}`
        : h.userPassed && h.cpuPassed
          ? "Both passed: back of the line"
          : "Tied: back of the line";
  return (
    <li
      className={`flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border px-3 py-2.5 ${
        latest ? "animate-pop border-violet-400/40 bg-violet-400/5" : "border-neutral-800 bg-neutral-900/50"
      }`}
    >
      <PlayerSilhouette
        teams={h.player.teams}
        number={jerseyNumber(h.player)}
        name={h.player.name}
        className="h-9 w-9"
      />
      <span className="min-w-[8rem] flex-1">
        <span className="block truncate text-sm font-bold text-white">{h.player.name}</span>
        <span
          className={`block text-xs font-semibold ${
            h.winner === "user" ? "text-brand-400" : h.winner === "cpu" ? "text-red-400" : "text-neutral-500"
          }`}
        >
          {outcome}
        </span>
      </span>
      {!h.autoAwarded && (
        <span className="flex shrink-0 gap-3 font-mono text-xs">
          <span className="text-neutral-400">
            You <span className="font-bold text-white">{bid(h.userPassed, h.userBid, h.userDropped)}</span>
          </span>
          <span className="text-neutral-400">
            CPU <span className="font-bold text-white">{bid(h.cpuPassed, h.cpuBid, h.cpuDropped)}</span>
          </span>
        </span>
      )}
    </li>
  );
}
