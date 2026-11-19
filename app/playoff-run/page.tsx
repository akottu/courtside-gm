"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import DraftBoard from "@/components/draft/DraftBoard";
import ModeResults, { ResultButton } from "@/components/draft/ModeResults";
import ModeSaveIndicator from "@/components/ModeSaveIndicator";
import { chemistryBoost } from "@/lib/chemistry";
import { type CpuDifficulty } from "@/lib/cpu";
import { bestSlotForPosition, createModeDraft, reoptimizeRoster, rulesOf, type DraftState } from "@/lib/draft";
import { historyOf, serializeModeRoster, seriesLogOf } from "@/lib/modeSave";
import { drawPool, poolName } from "@/lib/pools";
import { pickRandomPool } from "@/lib/randomPool";
import { setSeed } from "@/lib/rng";
import { simulateSeries, teamStrength, type SeriesResult } from "@/lib/simulation";
import { ROSTER_SIZE, type Roster } from "@/lib/types";
import { useModeDraft } from "@/lib/useModeDraft";

export default function PlayoffRunPage() {
  return (
    <Suspense fallback={null}>
      <PlayoffRunInner />
    </Suspense>
  );
}

// ── 8-team bracket ──────────────────────────────────────────────
const ROUND_NAMES = ["Quarterfinals", "Semifinals", "Finals"] as const;
const DRAFT_DIFFICULTY: CpuDifficulty = "starter";
const TEAM_NAMES = ["Team 1", "Team 2", "Team 3", "Team 4", "Team 5", "Team 6", "Team 7"];

interface BracketTeam {
  name: string;
  roster: Roster;
  strength: number;
  isUser: boolean;
  poolId: string;
}

interface BracketMatchup {
  teamA: number; // index into teams[]
  teamB: number;
  series: SeriesResult | null;
  winner: number | null; // index of winning team
}

interface Bracket {
  teams: BracketTeam[];
  rounds: BracketMatchup[][];
  currentRound: number;
  userTeamIdx: number;
  phase: "simulating" | "done";
  champion: boolean;
}

/** A CPU playoff team: the five best players of a random pool, in their best slots. */
function buildCpuTeam(poolId: string, seed: string): Roster {
  setSeed(seed);
  const roster: Roster = Array(ROSTER_SIZE).fill(null);
  const best = [...drawPool(poolId)].sort((a, b) => b.rating - a.rating).slice(0, ROSTER_SIZE);
  for (const player of best) {
    roster[bestSlotForPosition(player.positions, roster)] = { player, paid: 0, userBid: 0, cpuBid: 0 };
  }
  return reoptimizeRoster(roster);
}

function buildBracket(draft: DraftState): Bracket {
  const userTeam: BracketTeam = {
    name: "You",
    roster: draft.userRoster,
    strength: teamStrength(draft.userRoster),
    isUser: true,
    poolId: draft.category,
  };
  const cpuTeams: BracketTeam[] = TEAM_NAMES.map((name, i) => {
    const poolId = pickRandomPool();
    const roster = buildCpuTeam(poolId, `po-cpu-${i}-${Date.now()}`);
    return { name, roster, strength: teamStrength(roster), isUser: false, poolId };
  });
  const teams = [userTeam, ...cpuTeams].sort(() => Math.random() - 0.5);
  return {
    teams,
    userTeamIdx: teams.findIndex((t) => t.isUser),
    // Quarterfinals: 0v7, 1v6, 2v5, 3v4
    rounds: [
      [
        [0, 7],
        [1, 6],
        [2, 5],
        [3, 4],
      ].map(([teamA, teamB]) => ({ teamA, teamB, series: null, winner: null })),
    ],
    currentRound: 0,
    phase: "simulating",
    champion: false,
  };
}

/** A matchup's series seen from the user's side (simulateSeries calls team A "user"). */
function userView(series: SeriesResult, userIsA: boolean): SeriesResult {
  if (userIsA) return series;
  return {
    ...series,
    games: series.games.map((g) => ({ ...g, userScore: g.cpuScore, cpuScore: g.userScore, userWin: !g.userWin })),
    userWins: series.cpuWins,
    cpuWins: series.userWins,
    winner: series.winner === "user" ? "cpu" : "user",
  };
}

function BracketView({ bracket }: { bracket: Bracket }) {
  return (
    <div className="flex w-full flex-col gap-5">
      {bracket.rounds.map((round, ri) => (
        <div key={ri} className="w-full">
          <p className="mb-2 text-center text-xs font-bold uppercase tracking-widest text-neutral-500">
            {ROUND_NAMES[ri] ?? `Round ${ri + 1}`}
          </p>
          <div className="flex flex-col gap-2">
            {round.map((m, mi) => {
              const a = bracket.teams[m.teamA];
              const b = bracket.teams[m.teamB];
              const done = m.winner !== null;
              const userIn = a.isUser || b.isUser;
              const row = (team: BracketTeam, idx: number) => (
                <span
                  className={`text-sm font-bold ${
                    team.isUser ? "text-amber-400" : m.winner === idx ? "text-green-400" : "text-neutral-300"
                  } ${done && m.winner !== idx ? "line-through opacity-50" : ""}`}
                >
                  {team.name}
                  <span className="ml-1 text-[10px] text-neutral-500">{team.strength.toFixed(1)}</span>
                </span>
              );
              return (
                <div
                  key={mi}
                  className={`animate-slide-in rounded-xl border px-4 py-2.5 ${
                    userIn ? "border-amber-500/30 bg-amber-500/5" : "border-neutral-800 bg-neutral-900/40"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex flex-col gap-0.5">
                      {row(a, m.teamA)}
                      {row(b, m.teamB)}
                    </div>
                    {done && m.series ? (
                      <div className="text-right">
                        <p className="font-mono text-sm font-bold text-white">
                          {Math.max(m.series.userWins, m.series.cpuWins)}–{Math.min(m.series.userWins, m.series.cpuWins)}
                        </p>
                        <p
                          className={`text-[10px] font-bold ${
                            bracket.teams[m.winner!].isUser ? "text-green-400" : userIn ? "text-red-400" : "text-neutral-500"
                          }`}
                        >
                          {bracket.teams[m.winner!].isUser ? "You advance" : userIn ? "You lose" : `${bracket.teams[m.winner!].name} wins`}
                        </p>
                      </div>
                    ) : (
                      <span className="text-xs text-neutral-600">Playing…</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function PlayoffRunInner() {
  const { draft, setDraft, bid, pass, place } = useModeDraft(null);
  const [bracket, setBracket] = useState<Bracket | null>(null);
  const initRef = useRef(false);

  const start = useCallback(() => {
    setSeed(`playoff-${Date.now()}`);
    const poolId = pickRandomPool();
    setBracket(null);
    setDraft(createModeDraft({ category: poolId, pool: drawPool(poolId), difficulty: DRAFT_DIFFICULTY }));
    window.scrollTo(0, 0);
  }, [setDraft]);

  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;
    start();
  }, [start]);

  // Draft finished → seed the bracket.
  useEffect(() => {
    if (draft?.phase === "done" && !bracket) setBracket(buildBracket(draft));
  }, [draft, bracket]);

  // Play the bracket one round at a time, pausing so each round shows.
  useEffect(() => {
    if (!bracket || bracket.phase !== "simulating") return;
    const t = setTimeout(() => {
      setBracket((prev) => {
        if (!prev || prev.phase !== "simulating") return prev;
        const r = prev.currentRound;
        const simmed = prev.rounds[r].map((m) => {
          const a = prev.teams[m.teamA];
          const b = prev.teams[m.teamB];
          const series = simulateSeries(a.roster, b.roster, a.poolId, `po-r${r}-${m.teamA}v${m.teamB}`);
          return { ...m, series, winner: series.winner === "user" ? m.teamA : m.teamB };
        });
        const rounds = prev.rounds.map((round, i) => (i === r ? simmed : round));
        const userMatch = simmed.find((m) => m.teamA === prev.userTeamIdx || m.teamB === prev.userTeamIdx);
        const userAdvanced = userMatch?.winner === prev.userTeamIdx;
        if (r >= ROUND_NAMES.length - 1 || !userAdvanced) {
          return { ...prev, rounds, phase: "done", champion: userAdvanced && r >= ROUND_NAMES.length - 1 };
        }
        const next: BracketMatchup[] = [];
        for (let i = 0; i + 1 < simmed.length; i += 2) {
          next.push({ teamA: simmed[i].winner!, teamB: simmed[i + 1].winner!, series: null, winner: null });
        }
        return { ...prev, rounds: [...rounds, next], currentRound: r + 1 };
      });
    }, 1400);
    return () => clearTimeout(t);
  }, [bracket]);

  if (!draft) {
    return <main className="flex min-h-screen items-center justify-center text-neutral-500">Setting up the playoffs…</main>;
  }

  if (draft.phase !== "done") {
    return (
      <DraftBoard
        draft={draft}
        categoryName={`🏆 Playoff Run · ${poolName(draft.category)}`}
        onBid={bid}
        onPass={pass}
        onPlace={place}
        top={
          <div className="rounded-xl border border-neutral-800 bg-neutral-900/40 px-4 py-2.5 text-center text-xs text-neutral-400">
            Draft your team, then take it through an 8-team bracket: Quarterfinals → Semifinals → Finals.
          </div>
        }
      />
    );
  }

  if (!bracket || bracket.phase !== "done") {
    return (
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center gap-6 px-4 py-10">
        <h1 className="text-center text-2xl font-extrabold text-white">🏆 The Bracket</h1>
        <p className="-mt-3 text-sm text-neutral-500">Your team is in. Playing it out…</p>
        {bracket && <BracketView bracket={bracket} />}
      </main>
    );
  }

  // The series that decided the run: the Finals, or the round you went out in.
  const lastRound = bracket.rounds[bracket.currentRound];
  const deciding = lastRound.find((m) => m.teamA === bracket.userTeamIdx || m.teamB === bracket.userTeamIdx)!;
  const userIsA = deciding.teamA === bracket.userTeamIdx;
  const opponentTeam = bracket.teams[userIsA ? deciding.teamB : deciding.teamA];
  const series = userView(deciding.series!, userIsA);
  const roundName = ROUND_NAMES[bracket.currentRound];
  const shown: DraftState = { ...draft, cpuRoster: opponentTeam.roster };

  const userStrength = teamStrength(draft.userRoster) + chemistryBoost(draft.userRoster, draft.category);
  const oppStrength = teamStrength(opponentTeam.roster) + chemistryBoost(opponentTeam.roster, opponentTeam.poolId);
  const labels = rulesOf(draft).slotLabels as string[];
  const roundsWon = bracket.champion ? ROUND_NAMES.length : bracket.currentRound;

  return (
    <ModeResults
      draft={shown}
      series={series}
      opponent={opponentTeam.name}
      historyOpponent="CPU"
      opponentDrafted={false}
      seriesTitle={`${roundName} vs ${opponentTeam.name}`}
      userStrength={userStrength}
      cpuStrength={oppStrength}
      resultText={
        bracket.champion
          ? `🏆 CHAMPIONS! ${series.userWins}-${series.cpuWins} IN THE FINALS`
          : `OUT IN THE ${roundName.toUpperCase()} ${series.userWins}-${series.cpuWins}`
      }
      status={
        <div
          className={`rounded-2xl border px-6 py-4 text-center ${
            bracket.champion ? "border-amber-500/40 bg-amber-500/5" : "border-red-500/40 bg-red-500/5"
          }`}
        >
          <p className="text-xs font-bold uppercase tracking-widest text-neutral-400">🏆 Playoff Run</p>
          <p className={`mt-1 text-xl font-extrabold ${bracket.champion ? "text-amber-400" : "text-red-400"}`}>
            {bracket.champion ? "You won the bracket!" : `Eliminated in the ${roundName}`}
          </p>
          <p className="mt-1 text-xs text-neutral-500">
            {roundsWon} of {ROUND_NAMES.length} rounds won
          </p>
        </div>
      }
      save={
        <ModeSaveIndicator
          difficulty={DRAFT_DIFFICULTY}
          params={{
            mode: "playoff-run",
            category: draft.category,
            userRoster: serializeModeRoster(draft.userRoster, labels),
            cpuRoster: serializeModeRoster(opponentTeam.roster, labels),
            userAvgRating: userStrength,
            cpuAvgRating: oppStrength,
            seriesResult: `${roundsWon}-${bracket.champion ? 0 : 1}`,
            userWon: bracket.champion,
            draftHistory: historyOf(draft.history),
            seriesLog: seriesLogOf(series),
          }}
        />
      }
      actions={
        <>
          <ResultButton onClick={start}>New run</ResultButton>
          <ResultButton variant="quiet" onClick={() => (window.location.href = "/")}>
            Home
          </ResultButton>
        </>
      }
    >
      <div>
        <h2 className="mb-4 text-center text-2xl font-extrabold text-white">The Bracket</h2>
        <BracketView bracket={bracket} />
      </div>
    </ModeResults>
  );
}
