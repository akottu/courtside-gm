"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import BidInput from "@/components/BidInput";
import ModeSaveIndicator from "@/components/ModeSaveIndicator";
import PlayerCard from "@/components/PlayerCard";
import SimpleDraftHistory from "@/components/SimpleDraftHistory";
import RosterSlot from "@/components/RosterSlot";
import SiteHeader from "@/components/SiteHeader";
import { getCpuBid, type CpuDifficulty } from "@/lib/cpu";
import { resolveBid } from "@/lib/modeBid";
import { serializeModeRoster } from "@/lib/modeSave";
import { optimalAssignment, penaltyForSlot } from "@/lib/positionPenalty";
import { drawPool, poolName } from "@/lib/pools";
import { pickRandomPool } from "@/lib/randomPool";
import { setSeed, random } from "@/lib/rng";
import { simulateSeries, teamStrength, type SeriesResult } from "@/lib/simulation";
import type { Player, RosterEntry, Roster, Side } from "@/lib/types";
import { ROSTER_SIZE, STARTING_BUDGET } from "@/lib/types";

export default function PlayoffRunPage() {
  return (
    <Suspense fallback={null}>
      <PlayoffRunInner />
    </Suspense>
  );
}

// ── 8-team bracket ──────────────────────────────────────────────
const ROUND_NAMES = ["Quarterfinals", "Semifinals", "Finals"] as const;
const CPU_DIFFICULTIES: CpuDifficulty[] = [
  "starter", "pro", "all-star", "superstar", "hall-of-fame", "starter", "all-star",
];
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

type PlayoffPhase = "drafting" | "bracket" | "simulating" | "done";

interface DraftState {
  pool: Player[];
  queue: Player[];
  current: Player | null;
  userBudget: number;
  cpuBudget: number;
  userRoster: Roster;
  cpuRoster: Roster;
  history: { player: Player; userBid: number; cpuBid: number; winner: Side; paid: number }[];
}

interface PlayoffState {
  phase: PlayoffPhase;
  poolId: string;
  draft: DraftState | null;
  teams: BracketTeam[];
  rounds: BracketMatchup[][];
  currentRound: number;
  userTeamIdx: number;
  champion: boolean;
}

// ── Helpers ──────────────────────────────────────────────────────
function emptyRoster(): Roster { return Array(ROSTER_SIZE).fill(null); }
function filledCount(roster: Roster): number { return roster.filter(Boolean).length; }

function autoPlace(roster: Roster, entry: RosterEntry): Roster {
  const next = [...roster];
  const open = roster.map((s, i) => (s === null ? i : -1)).filter((i) => i >= 0);
  if (open.length === 0) return next;
  if (open.length === 1) { next[open[0]] = entry; return next; }
  let bestSlot = open[0];
  let bestPenalty = Infinity;
  for (const slot of open) {
    const p = penaltyForSlot(entry.player.positions, slot);
    if (p < bestPenalty) { bestPenalty = p; bestSlot = slot; }
  }
  next[bestSlot] = entry;
  return next;
}

function reoptimize(roster: Roster): Roster {
  const players = roster.filter(Boolean).map((e) => e!);
  if (players.length < 2) return roster;
  const assignment = optimalAssignment(players.map((e) => e.player));
  const next: Roster = Array(ROSTER_SIZE).fill(null);
  for (let slot = 0; slot < assignment.length; slot++) {
    next[slot] = players[assignment[slot]];
  }
  return next;
}

/** Build a CPU team by drafting against itself with the given difficulty. */
function buildCpuTeam(poolId: string, difficulty: CpuDifficulty, seed: string): Roster {
  setSeed(seed);
  const pool = drawPool(poolId);
  const roster = emptyRoster();
  // Simple greedy: assign players to best slots by rating
  const sorted = [...pool].sort((a, b) => b.rating - a.rating);
  for (let i = 0; i < ROSTER_SIZE && i < sorted.length; i++) {
    const player = sorted[i];
    const open = roster.map((s, j) => (s === null ? j : -1)).filter((j) => j >= 0);
    let bestSlot = open[0];
    let bestPenalty = Infinity;
    for (const slot of open) {
      const p = penaltyForSlot(player.positions, slot);
      if (p < bestPenalty) { bestPenalty = p; bestSlot = slot; }
    }
    roster[bestSlot] = { player, paid: 0, userBid: 0, cpuBid: 0 };
  }
  return reoptimize(roster);
}

function initState(): PlayoffState {
  const poolId = pickRandomPool();
  setSeed(`playoff-${Date.now()}`);
  const pool = drawPool(poolId);
  const queue = [...pool];
  const current = queue.shift()!;

  return {
    phase: "drafting",
    poolId,
    draft: {
      pool, queue, current,
      userBudget: STARTING_BUDGET,
      cpuBudget: STARTING_BUDGET,
      userRoster: emptyRoster(),
      cpuRoster: emptyRoster(),
      history: [],
    },
    teams: [],
    rounds: [],
    currentRound: 0,
    userTeamIdx: 0,
    champion: false,
  };
}

// ── Component ────────────────────────────────────────────────────
function PlayoffRunInner() {
  const [state, setState] = useState<PlayoffState>(initState);
  const bid = useCallback((amount: number) => {
    setState((prev) => {
      if (!prev.draft || !prev.draft.current || prev.phase !== "drafting") return prev;
      const d = prev.draft;
      const player = d.current!;
      const cpuDecision = getCpuBid({
        player,
        budget: d.cpuBudget,
        slotsRemaining: ROSTER_SIZE - filledCount(d.cpuRoster),
        opponentSlotsRemaining: ROSTER_SIZE - filledCount(d.userRoster),
        opponentBudget: d.userBudget,
        poolAvgRating: d.pool.reduce((s, p) => s + p.rating, 0) / d.pool.length,
        cpuRoster: d.cpuRoster,
        category: prev.poolId,
        difficulty: "starter",
      });
      const cpuAmount = cpuDecision.passed ? 0 : cpuDecision.amount;
      const result = resolveBid(amount, cpuAmount, cpuDecision.passed, random(`po-tie-${d.history.length}`));

      // Both passed — re-queue the player
      if (result.winner === null) {
        const queue = [...d.queue, player];
        const next = queue.shift() ?? null;
        return { ...prev, draft: { ...d, queue, current: next } };
      }

      const winner = result.winner;
      const paid = result.paid;
      const userBid = result.userBid;
      const cpuBid = result.cpuBid;

      const entry: RosterEntry = { player, paid, userBid, cpuBid };
      let userRoster = d.userRoster;
      let cpuRoster = d.cpuRoster;
      let userBudget = d.userBudget;
      let cpuBudget = d.cpuBudget;

      if (winner === "user") { userRoster = autoPlace(userRoster, entry); userBudget -= paid; }
      else { cpuRoster = autoPlace(cpuRoster, entry); cpuBudget -= paid; }

      const history = [...d.history, { player, userBid, cpuBid, winner, paid }];
      const userFull = filledCount(userRoster) >= ROSTER_SIZE;
      const cpuFull = filledCount(cpuRoster) >= ROSTER_SIZE;

      if (userFull && cpuFull) {
        return { ...prev, draft: { ...d, current: null, userBudget, cpuBudget, userRoster: reoptimize(userRoster), cpuRoster: reoptimize(cpuRoster), history }, phase: "bracket" };
      }

      // Auto-award remaining
      const queue = [...d.queue];
      if (userFull || cpuFull) {
        const side: Side = userFull ? "cpu" : "user";
        while (queue.length > 0 && (side === "user" ? filledCount(userRoster) : filledCount(cpuRoster)) < ROSTER_SIZE) {
          const p = queue.shift()!;
          const autoEntry: RosterEntry = { player: p, paid: 0, userBid: 0, cpuBid: 0, auto: true };
          if (side === "user") userRoster = autoPlace(userRoster, autoEntry);
          else cpuRoster = autoPlace(cpuRoster, autoEntry);
          history.push({ player: p, userBid: 0, cpuBid: 0, winner: side, paid: 0 });
        }
        return { ...prev, draft: { ...d, queue: [], current: null, userBudget, cpuBudget, userRoster: reoptimize(userRoster), cpuRoster: reoptimize(cpuRoster), history }, phase: "bracket" };
      }

      const next = queue.shift() ?? null;
      return { ...prev, draft: { ...d, queue, current: next, userBudget, cpuBudget, userRoster, cpuRoster, history } };
    });
  }, []);

  const pass = useCallback(() => bid(-1), [bid]);

  // Build 8-team bracket after draft
  useEffect(() => {
    if (state.phase !== "bracket" || state.teams.length > 0) return;
    const userRoster = state.draft!.userRoster;
    const userStrength = teamStrength(userRoster);
    const userTeam: BracketTeam = { name: "You", roster: userRoster, strength: userStrength, isUser: true, poolId: state.poolId };

    // Build 7 CPU teams
    const cpuTeams: BracketTeam[] = [];
    for (let i = 0; i < 7; i++) {
      const cpuPoolId = pickRandomPool();
      const roster = buildCpuTeam(cpuPoolId, CPU_DIFFICULTIES[i], `po-cpu-${i}-${Date.now()}`);
      cpuTeams.push({
        name: TEAM_NAMES[i],
        roster,
        strength: teamStrength(roster),
        isUser: false,
        poolId: cpuPoolId,
      });
    }

    // Shuffle all 8 teams into bracket (user gets a random seed)
    const all = [userTeam, ...cpuTeams];
    const shuffled = [...all].sort(() => Math.random() - 0.5);
    const userIdx = shuffled.findIndex((t) => t.isUser);

    // Build quarterfinal matchups (0v7, 1v6, 2v5, 3v4)
    const qf: BracketMatchup[] = [
      { teamA: 0, teamB: 7, series: null, winner: null },
      { teamA: 1, teamB: 6, series: null, winner: null },
      { teamA: 2, teamB: 5, series: null, winner: null },
      { teamA: 3, teamB: 4, series: null, winner: null },
    ];

    setState((prev) => ({
      ...prev,
      teams: shuffled,
      userTeamIdx: userIdx,
      rounds: [qf],
      phase: "simulating",
      currentRound: 0,
    }));
  }, [state.phase, state.teams.length, state.draft, state.poolId]);

  // Simulate current round
  useEffect(() => {
    if (state.phase !== "simulating") return;
    const round = state.rounds[state.currentRound];
    if (!round || round.every((m) => m.winner !== null)) return;

    // Simulate all matchups in this round
    const simmed = round.map((m) => {
      if (m.winner !== null) return m;
      const teamA = state.teams[m.teamA];
      const teamB = state.teams[m.teamB];
      const series = simulateSeries(teamA.roster, teamB.roster, teamA.poolId, `po-r${state.currentRound}-${m.teamA}v${m.teamB}`);
      const winner = series.winner === "user" ? m.teamA : m.teamB;
      return { ...m, series, winner };
    });

    // Check if user is eliminated
    const userMatchup = simmed.find((m) => m.teamA === state.userTeamIdx || m.teamB === state.userTeamIdx);
    const userAdvanced = userMatchup?.winner === state.userTeamIdx;

    if (state.currentRound >= 2) {
      // Finals done
      setState((prev) => ({
        ...prev,
        rounds: prev.rounds.map((r, i) => (i === prev.currentRound ? simmed : r)),
        phase: "done",
        champion: userAdvanced,
      }));
      return;
    }

    // Build next round
    const nextRound: BracketMatchup[] = [];
    for (let i = 0; i < simmed.length; i += 2) {
      if (i + 1 < simmed.length) {
        nextRound.push({ teamA: simmed[i].winner!, teamB: simmed[i + 1].winner!, series: null, winner: null });
      }
    }

    const timer = setTimeout(() => {
      setState((prev) => ({
        ...prev,
        rounds: [...prev.rounds.map((r, i) => (i === prev.currentRound ? simmed : r)), nextRound],
        currentRound: prev.currentRound + 1,
        phase: userAdvanced ? "simulating" : "done",
        champion: false,
      }));
    }, 1500); // Brief delay so bracket updates are visible

    // Immediately update this round's results
    setState((prev) => ({
      ...prev,
      rounds: prev.rounds.map((r, i) => (i === prev.currentRound ? simmed : r)),
    }));

    return () => clearTimeout(timer);
  }, [state.phase, state.currentRound, state.rounds, state.teams, state.userTeamIdx]);

  function restart() {
    setState(initState());
  }

  const d = state.draft;
  const last = d && d.history.length > 0 ? d.history[d.history.length - 1] : null;

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-5 px-4 py-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-amber-400">🏆 Playoff Run</span>
            <span className="ml-2 text-xs text-neutral-500">8-Team Bracket</span>
          </div>
          {d && state.phase === "drafting" && (
            <div className="flex gap-4 text-sm font-bold">
              <span className="text-amber-400">${d.userBudget}</span>
              <span className="text-neutral-500">CPU ${d.cpuBudget}</span>
            </div>
          )}
        </div>

        {/* Draft phase */}
        {state.phase === "drafting" && d && d.current && (
          <>
            <div className="rounded-xl border border-neutral-800 bg-neutral-900/40 px-4 py-2.5 text-center">
              <p className="text-xs text-neutral-400">
                Draft your team · {poolName(state.poolId)} · then watch the bracket play out
              </p>
            </div>

            <div className="flex flex-col items-center gap-4">
              {last && (
                <p className="w-full rounded-xl border border-neutral-800 bg-neutral-900/60 px-3 py-2 text-center text-xs text-neutral-400">
                  {last.player.name}: you ${last.userBid}, CPU ${last.cpuBid} →{" "}
                  <span className={last.winner === "user" ? "font-bold text-amber-400" : "font-bold text-neutral-300"}>
                    {last.winner === "user" ? "yours" : "CPU's"} for ${last.paid}
                  </span>
                </p>
              )}
              <p className="text-xs text-neutral-500">Player {d.history.length + 1} of {d.pool.length}</p>
              <PlayerCard player={d.current} showRating size="md" />
              <BidInput
                key={d.current.id}
                budget={d.userBudget}
                opponentBudget={d.cpuBudget}
                disabled={false}
                timed={false}
                onSubmit={(amount) => bid(amount)}
                onPass={() => pass()}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <h3 className="mb-1.5 text-xs font-bold text-neutral-400">Your Roster</h3>
                <div className="flex flex-col gap-1.5">{d.userRoster.map((e, i) => <RosterSlot key={i} entry={e} index={i} />)}</div>
              </div>
              <div>
                <h3 className="mb-1.5 text-xs font-bold text-neutral-400">CPU Roster</h3>
                <div className="flex flex-col gap-1.5">{d.cpuRoster.map((e, i) => <RosterSlot key={i} entry={e} index={i} />)}</div>
              </div>
            </div>

            {d.history.length > 0 && <SimpleDraftHistory history={d.history} />}
          </>
        )}

        {/* Bracket view */}
        {(state.phase === "simulating" || state.phase === "done") && state.teams.length > 0 && (
          <div className="flex flex-col items-center gap-6">
            {state.phase === "done" && (
              <div className={`rounded-2xl border px-6 py-5 text-center ${
                state.champion ? "border-amber-500/40 bg-amber-500/5" : "border-red-500/40 bg-red-500/5"
              }`}>
                <p className="text-xs font-bold uppercase tracking-widest text-neutral-400">
                  {state.champion ? "🏆 Champion!" : "Eliminated"}
                </p>
                <p className={`mt-1 text-2xl font-extrabold ${state.champion ? "text-amber-400" : "text-red-400"}`}>
                  {state.champion ? "You won the bracket!" : `Eliminated in the ${ROUND_NAMES[state.currentRound]}`}
                </p>
              </div>
            )}

            {/* Bracket rounds */}
            {state.rounds.map((round, ri) => (
              <div key={ri} className="w-full">
                <p className="mb-2 text-center text-xs font-bold uppercase tracking-widest text-neutral-500">
                  {ROUND_NAMES[ri] ?? `Round ${ri + 1}`}
                </p>
                <div className="flex flex-col gap-2">
                  {round.map((m, mi) => {
                    const teamA = state.teams[m.teamA];
                    const teamB = state.teams[m.teamB];
                    const done = m.winner !== null;
                    return (
                      <div key={mi} className="rounded-xl border border-neutral-800 bg-neutral-900/40 px-4 py-2.5">
                        <div className="flex items-center justify-between">
                          <div className="flex flex-col gap-0.5">
                            <span className={`text-sm font-bold ${
                              teamA.isUser ? "text-amber-400" : m.winner === m.teamA ? "text-green-400" : "text-neutral-300"
                            } ${done && m.winner !== m.teamA ? "line-through opacity-50" : ""}`}>
                              {teamA.isUser ? "You" : teamA.name}
                              <span className="ml-1 text-[10px] text-neutral-500">{teamA.strength.toFixed(1)}</span>
                            </span>
                            <span className={`text-sm font-bold ${
                              teamB.isUser ? "text-amber-400" : m.winner === m.teamB ? "text-green-400" : "text-neutral-300"
                            } ${done && m.winner !== m.teamB ? "line-through opacity-50" : ""}`}>
                              {teamB.isUser ? "You" : teamB.name}
                              <span className="ml-1 text-[10px] text-neutral-500">{teamB.strength.toFixed(1)}</span>
                            </span>
                          </div>
                          {done && m.series && (
                            <div className="text-right">
                              <p className="font-mono text-sm font-bold text-white">
                                {m.series.userWins}–{m.series.cpuWins}
                              </p>
                              <p className={`text-[10px] font-bold ${
                                (m.winner === m.teamA && teamA.isUser) || (m.winner === m.teamB && teamB.isUser) ? "text-green-400" :
                                teamA.isUser || teamB.isUser ? "text-red-400" : "text-neutral-500"
                              }`}>
                                {state.teams[m.winner!].isUser ? "You advance" :
                                  teamA.isUser || teamB.isUser ? "You lose" :
                                  `${state.teams[m.winner!].name} wins`}
                              </p>
                            </div>
                          )}
                          {!done && (
                            <span className="text-xs text-neutral-600">Pending</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}

            {/* Save + buttons */}
            {state.phase === "done" && d && (
              <>
                <ModeSaveIndicator
                  params={{
                    mode: "playoff-run",
                    category: state.poolId,
                    userRoster: serializeModeRoster(d.userRoster, ["PG", "SG", "SF", "PF", "C"]),
                    cpuRoster: serializeModeRoster(d.cpuRoster, ["PG", "SG", "SF", "PF", "C"]),
                    userAvgRating: teamStrength(d.userRoster),
                    cpuAvgRating: teamStrength(d.cpuRoster),
                    seriesResult: state.champion ? "3-0" : `${state.currentRound}-${3 - state.currentRound}`,
                    userWon: state.champion,
                  }}
                />
                <div className="flex gap-3">
                  <button onClick={restart} className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-black transition hover:bg-amber-400">
                    New Run
                  </button>
                  <Link href="/" className="rounded-xl border border-neutral-700 bg-neutral-800 px-5 py-2.5 text-sm font-bold text-neutral-300 transition hover:bg-neutral-700">
                    Home
                  </Link>
                </div>
              </>
            )}
          </div>
        )}
      </main>
    </>
  );
}
