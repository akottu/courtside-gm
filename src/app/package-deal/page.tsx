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
import { rulesOf } from "@/domain/draft/draft";
import PlayerCard from "@/components/draft/PlayerCard";
import { createPackageDraft, expandPackageRoster, pairOf } from "@/domain/modes/packageDeal";
import { historyOf, serializeModeRoster, seriesLogOf } from "@/domain/modes/modeRecord";
import { isValidPoolId, poolSize } from "@/domain/players/pools";
import { poolPlayersNeeded } from "@/domain/modes/poolNeeds";
import { pickRandomPool } from "@/domain/players/randomPool";
import { useOwnedPools } from "@/hooks/OwnedPools";
import { seedBrowserGame } from "@/domain/rng";
import { simulateSeries, teamStrength } from "@/domain/simulation/simulation";
import { useModeDraft } from "@/hooks/useModeDraft";
import { useModeWeekRun } from "@/hooks/useModeOfTheWeek";
import PageSkeleton from "@/components/ui/PageSkeleton";
import NewGamePerUrl from "@/components/draft/NewGamePerUrl";
import CenteredMessage from "@/components/ui/CenteredMessage";

const DEFAULT_DIFFICULTY: CpuDifficulty = "starter";

/** Saved at every step, so a refresh picks the game up where it was (src/data/activeGame). */
const GAME = { mode: "package-deal", label: "Package Deal" };

export default function PackageDealPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NewGamePerUrl>
        <PackageDealInner />
      </NewGamePerUrl>
    </Suspense>
  );
}

/**
 * Package Deal: players come up in pairs and one bid buys both. $25 each,
 * three pairs a side; when the draft ends your weakest fit of the six is cut
 * and the best five play (src/domain/modes/packageDeal).
 */
function PackageDealInner() {
  const canPlay = useOwnedPools();
  const router = useRouter();
  const params = useSearchParams();
  // Custom games vs a CPU pass ?category= and ?diff=; random and Starter otherwise.
  // The Weekly Mode (?week=): its pool and CPU level; each try draws its own players.
  const modeWeek = useModeWeekRun("package-deal");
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
    seedBrowserGame(week ? `${week.seed}-${Date.now()}` : `package-deal-${Date.now()}`);
    const requested = week?.pool ?? params.get("category");
    // Six pairs need twelve players: a smaller pool (asked for or not) gives way to a random one that fits.
    const needed = poolPlayersNeeded("package-deal");
    const poolId =
      requested && isValidPoolId(requested) && poolSize(requested) >= needed
        ? requested
        : pickRandomPool(needed, canPlay);
    setDraft(createPackageDraft(poolId, DIFFICULTY));
  }, [canPlay, week, setDraft, params, DIFFICULTY, resume]);

  const done = draft?.phase === "done";
  // At the end, each side's three pairs become its best five.
  const final = useMemo(() => {
    if (!draft || !done) return null;
    const you = expandPackageRoster(draft, draft.userRoster);
    const cpu = expandPackageRoster(draft, draft.cpuRoster);
    return {
      draft: { ...draft, rules: undefined, userRoster: you.roster, cpuRoster: cpu.roster },
      youCut: you.cut,
      cpuCut: cpu.cut,
    };
  }, [draft, done]);
  const series = useMemo(
    () =>
      final
        ? simulateSeries(
            final.draft.userRoster,
            final.draft.cpuRoster,
            final.draft.category,
            `package-deal-${final.draft.category}`,
          )
        : null,
    [final],
  );

  if (!draft) {
    return (
      <CenteredMessage busy fullScreen>
        Setting up the auction…
      </CenteredMessage>
    );
  }

  if (!done || !series || !final) {
    return (
      <DraftBoard
        draft={draft}
        renderBiddingCard={(standIn) => {
          const pair = pairOf(draft, standIn.id);
          if (!pair) return <PlayerCard player={standIn} showRating size="md" />;
          return (
            <div className="flex w-full flex-col gap-2">
              <p className="text-center text-xs font-bold uppercase tracking-[0.14em] text-amber-300">
                One bid buys both
              </p>
              {pair.map((p) => (
                <PlayerCard key={p.id} player={p} showRating size="md" />
              ))}
            </div>
          );
        }}
        categoryName={
          <>
            <IconText text="🔗 Package Deal · " />
            <PoolLabel id={draft.category} />
          </>
        }
        onBid={bid}
        onPass={pass}
        onPlace={place}
      />
    );
  }

  const end = final.draft;
  const userStrength = teamStrength(end.userRoster) + chemistryBoost(end.userRoster, end.category);
  const cpuStrength = teamStrength(end.cpuRoster) + chemistryBoost(end.cpuRoster, end.category);
  const labels = rulesOf(end).slotLabels as string[];
  const won = series.winner === "user";

  return (
    <ModeResults
      draft={end}
      series={series}
      userStrength={userStrength}
      cpuStrength={cpuStrength}
      recapSeries={series}
      resultText={
        won ? `YOU WIN ${series.userWins}-${series.cpuWins}!` : `CPU WINS ${series.cpuWins}-${series.userWins}`
      }
      benched={{ user: final.youCut, cpu: final.cpuCut, label: "Cut" }}
      status={
        <div className="rounded-xl border border-amber-400/20 bg-amber-400/5 px-4 py-2.5 text-center text-xs text-amber-200">
          <Icon name="link" /> Six players became five:{" "}
          {final.youCut ? (
            <>
              you cut <span className="font-semibold text-white">{final.youCut.player.name}</span>
            </>
          ) : (
            "you kept everyone"
          )}
          {" · "}
          {final.cpuCut ? (
            <>
              the CPU cut <span className="font-semibold text-white">{final.cpuCut.player.name}</span>
            </>
          ) : (
            "the CPU kept everyone"
          )}
        </div>
      }
      save={
        <ModeSaveIndicator
          modeWeek={modeWeek}
          difficulty={DIFFICULTY}
          params={{
            mode: "package-deal",
            category: end.category,
            userRoster: serializeModeRoster(end.userRoster, labels),
            cpuRoster: serializeModeRoster(end.cpuRoster, labels),
            userAvgRating: userStrength,
            cpuAvgRating: cpuStrength,
            seriesResult: `${Math.max(series.userWins, series.cpuWins)}-${Math.min(series.userWins, series.cpuWins)}`,
            userWon: won,
            draftHistory: historyOf(end.history),
            seriesLog: seriesLogOf(series),
          }}
        />
      }
      actions={
        <ResultActions origin={origin} mode="package-deal" onRunItBack={() => router.push(rerunUrl(end.category))} />
      }
    />
  );
}
