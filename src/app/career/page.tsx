"use client";

import { IconText } from "@/components/ui/Icon";
import { PoolLabel } from "@/components/ui/TeamBadge";
import Icon from "@/components/ui/Icon";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import DraftBoard from "@/components/draft/DraftBoard";
import ModeResults, { ResultButton } from "@/components/draft/ModeResults";
import ModeSaveIndicator from "@/components/results/ModeSaveIndicator";
import PlayerCard from "@/components/draft/PlayerCard";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { DIFFICULTY_LABELS, type CpuDifficulty } from "@/domain/cpu/cpu";
import { bestSlotForPosition, createModeDraft, reoptimizeRoster, rulesOf, type DraftState } from "@/domain/draft/draft";
import { historyOf, serializeModeRoster, seriesLogOf } from "@/domain/modes/modeRecord";
import { drawPool, getPool, isValidPoolId, poolName } from "@/domain/players/pools";
import { pickRandomPool } from "@/domain/players/randomPool";
import { random, seedBrowserGame, withSeed } from "@/domain/rng";
import { simulateSeries, teamStrength, type SeriesResult } from "@/domain/simulation/simulation";
import { ROSTER_SIZE, type Roster } from "@/domain/types";
import { useModeDraft } from "@/hooks/useModeDraft";
import PageSkeleton from "@/components/ui/PageSkeleton";
import NewGamePerUrl from "@/components/draft/NewGamePerUrl";
import { rerunUrl } from "@/hooks/gameOrigin";
import CenteredMessage from "@/components/ui/CenteredMessage";

export default function CareerPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NewGamePerUrl>
        <CareerInner />
      </NewGamePerUrl>
    </Suspense>
  );
}

/**
 * Story Mode (route /career) — draft your team once, then take it through a 5-series season
 * against tougher and tougher opponents. Lose in the playoffs and you're out.
 */
const DRAFT_DIFFICULTY: CpuDifficulty = "starter";
const SEASON: { name: string; difficulty: CpuDifficulty }[] = [
  { name: "Regular Season G1", difficulty: "pro" },
  { name: "Regular Season G2", difficulty: "pro" },
  { name: "First Round", difficulty: "starter" },
  { name: "Conference Finals", difficulty: "all-star" },
  { name: "NBA Finals", difficulty: "superstar" },
];
const OPPONENT_POOLS = [
  "modern-day",
  "hall-of-fame",
  "fan-favorites",
  "all-stars",
  "champions",
  "goat-debate",
  "nba-75",
];

interface SeasonGame {
  series: SeriesResult;
  opponentRoster: Roster;
  opponentPool: string;
}

/** An opponent: five of a random 10-player draw — the tougher the tier, the closer to the top five. */
function buildOpponent(poolId: string, difficulty: CpuDifficulty, seed: string): Roster {
  return withSeed(seed, () => buildOpponentRoster(poolId, difficulty));
}

function buildOpponentRoster(poolId: string, difficulty: CpuDifficulty): Roster {
  const sorted = [...getPool(poolId)]
    .sort(() => random("career-cpu") - 0.5)
    .slice(0, 10)
    .sort((a, b) => b.rating - a.rating);
  const skip = difficulty === "superstar" ? 0 : difficulty === "starter" || difficulty === "all-star" ? 1 : 2;
  const roster: Roster = Array(ROSTER_SIZE).fill(null);
  for (const player of sorted.slice(skip, skip + ROSTER_SIZE)) {
    roster[bestSlotForPosition(player.positions, roster)] = { player, paid: 0, userBid: 0, cpuBid: 0 };
  }
  return reoptimizeRoster(roster);
}

const strength = (roster: Roster, category: string) => teamStrength(roster) + chemistryBoost(roster, category);

function SeasonStrip({ games, current }: { games: SeasonGame[]; current: number }) {
  return (
    <div className="flex gap-1">
      {SEASON.map((g, i) => {
        const r = games[i];
        return (
          <div
            key={g.name}
            className={`flex-1 rounded-lg border px-1 py-1.5 text-center text-[9px] font-bold ${
              r
                ? r.series.winner === "user"
                  ? "border-green-500/40 bg-green-500/10 text-green-400"
                  : "border-red-500/40 bg-red-500/10 text-red-400"
                : i === current
                  ? "border-violet-400/40 bg-violet-400/10 text-violet-300"
                  : "border-neutral-800 text-neutral-600"
            }`}
          >
            {g.name.replace("Regular Season ", "RS ")}
          </div>
        );
      })}
    </div>
  );
}

function CareerInner() {
  const router = useRouter();
  const params = useSearchParams();
  const { draft, setDraft, bid, pass, place } = useModeDraft(null);
  const [games, setGames] = useState<SeasonGame[]>([]);
  const [showing, setShowing] = useState<number | null>(null); // index of the series on screen
  const initRef = useRef(false);

  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;
    const requested = params.get("category");
    const poolId = requested && isValidPoolId(requested) ? requested : pickRandomPool();
    seedBrowserGame(`career-${Date.now()}`);
    setDraft(createModeDraft({ category: poolId, pool: drawPool(poolId), difficulty: DRAFT_DIFFICULTY }));
  }, [params, setDraft]);

  const record = useMemo(
    () => ({
      wins: games.filter((g) => g.series.winner === "user").length,
      losses: games.filter((g) => g.series.winner === "cpu").length,
    }),
    [games],
  );
  // Out after any playoff loss (game 3 on); the season ends after the Finals.
  const eliminated = games.some((g, i) => i >= 2 && g.series.winner === "cpu");
  const seasonOver = eliminated || games.length === SEASON.length;
  const champion = games.length === SEASON.length && !eliminated && games[SEASON.length - 1].series.winner === "user";

  if (!draft) {
    return (
      <CenteredMessage busy fullScreen>
        Starting your career…
      </CenteredMessage>
    );
  }

  if (draft.phase !== "done") {
    return (
      <DraftBoard
        draft={draft}
        categoryName={
          <>
            <IconText text="📈 Story Mode · " />
            <PoolLabel id={draft.category} />
          </>
        }
        onBid={bid}
        onPass={pass}
        onPlace={place}
        top={
          <div className="rounded-xl border border-violet-400/20 bg-violet-400/5 px-4 py-2.5 text-center text-xs text-violet-200">
            Draft your roster for the season. This team plays all five series: two regular-season, three playoff rounds.
          </div>
        }
      />
    );
  }

  const done = draft as DraftState;

  function playNext() {
    const i = games.length;
    const game = SEASON[i];
    const opponentPool = OPPONENT_POOLS[Math.floor(Math.random() * OPPONENT_POOLS.length)];
    const opponentRoster = buildOpponent(opponentPool, game.difficulty, `career-opp-${i}-${Date.now()}`);
    const series = simulateSeries(done.userRoster, opponentRoster, done.category, `career-s${i}-${Date.now()}`);
    setGames((g) => [...g, { series, opponentRoster, opponentPool }]);
    setShowing(i);
    window.scrollTo(0, 0);
  }

  // Before a series: the matchup and your lineup.
  if (showing === null || showing !== games.length - 1) {
    const next = SEASON[games.length];
    return (
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-6 px-4 py-10">
        <SeasonStrip games={games} current={games.length} />
        <div className="rounded-2xl border border-violet-400/30 bg-violet-400/5 px-6 py-5 text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-violet-300">{next.name}</p>
          <p className="mt-1 text-sm text-neutral-400">
            vs {/^[AEIOU]/.test(DIFFICULTY_LABELS[next.difficulty]) ? "an" : "a"} {DIFFICULTY_LABELS[next.difficulty]}{" "}
            team
          </p>
          <button
            onClick={playNext}
            className="mt-4 rounded-xl bg-violet-400 px-6 py-2.5 text-sm font-bold text-black transition hover:bg-violet-300 active:scale-[0.98]"
          >
            Play Series
          </button>
        </div>
        <div>
          <h2 className="mb-2 text-center text-sm font-semibold uppercase tracking-wide text-amber-400">
            Your Squad &mdash; {strength(done.userRoster, done.category).toFixed(1)} · {record.wins}W–{record.losses}L
          </h2>
          <div className="flex flex-col gap-1.5">
            {done.userRoster.map((e, i) =>
              e ? <PlayerCard key={i} player={e.player} showRating slotIndex={i} size="row" /> : null,
            )}
          </div>
        </div>
      </main>
    );
  }

  // After a series: the standard results layout, against this opponent.
  const current = games[showing];
  const game = SEASON[showing];
  const won = current.series.winner === "user";
  const opponentName = `${poolName(current.opponentPool)} ${DIFFICULTY_LABELS[game.difficulty]}s`;
  const shown: DraftState = { ...done, cpuRoster: current.opponentRoster };
  const userStrength = strength(done.userRoster, done.category);
  const oppStrength = strength(current.opponentRoster, current.opponentPool);
  const labels = rulesOf(done).slotLabels as string[];

  return (
    <ModeResults
      key={showing}
      draft={shown}
      series={current.series}
      opponent={opponentName}
      historyOpponent="CPU"
      opponentDrafted={false}
      seriesTitle={game.name}
      userStrength={userStrength}
      cpuStrength={oppStrength}
      resultText={
        seasonOver
          ? champion
            ? `🏆 CHAMPIONS! ${record.wins}-${record.losses} SEASON`
            : eliminated
              ? `ELIMINATED IN THE ${game.name.toUpperCase()}`
              : `SEASON OVER · ${record.wins}-${record.losses}`
          : won
            ? `SERIES WIN ${current.series.userWins}-${current.series.cpuWins}`
            : `SERIES LOSS ${current.series.userWins}-${current.series.cpuWins}`
      }
      status={<SeasonStrip games={games} current={games.length} />}
      save={
        seasonOver ? (
          <ModeSaveIndicator
            difficulty={DRAFT_DIFFICULTY}
            params={{
              mode: "career",
              category: done.category,
              userRoster: serializeModeRoster(done.userRoster, labels),
              cpuRoster: serializeModeRoster(current.opponentRoster, labels),
              userAvgRating: userStrength,
              cpuAvgRating: oppStrength,
              seriesResult: `${record.wins}-${record.losses}`,
              userWon: champion,
              draftHistory: historyOf(done.history),
              seriesLog: seriesLogOf(current.series),
            }}
          />
        ) : undefined
      }
      actions={
        seasonOver ? (
          <>
            <ResultButton onClick={() => router.push(rerunUrl(null))}>Run it back</ResultButton>
            <ResultButton variant="quiet" onClick={() => router.push("/")}>
              Home
            </ResultButton>
          </>
        ) : (
          <ResultButton onClick={() => setShowing(null)}>
            Next: {SEASON[games.length].name} <Icon name="arrow_forward" />
          </ResultButton>
        )
      }
    />
  );
}
