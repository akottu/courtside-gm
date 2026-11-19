"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import BidInput from "@/components/BidInput";
import ModeSaveIndicator from "@/components/ModeSaveIndicator";
import PlayerCard from "@/components/PlayerCard";
import RosterSlot from "@/components/RosterSlot";
import SiteHeader from "@/components/SiteHeader";
import { getCpuBid, type CpuDifficulty } from "@/lib/cpu";
import { serializeModeRoster } from "@/lib/modeSave";
import { getPool } from "@/lib/pools";
import { optimalAssignment, penaltyForSlot } from "@/lib/positionPenalty";
import { setSeed, random } from "@/lib/rng";
import { simulateSeries, teamStrength, type SeriesResult } from "@/lib/simulation";
import type { Player, Roster, RosterEntry, Side } from "@/lib/types";
import { ROSTER_SIZE, STARTING_BUDGET } from "@/lib/types";

export default function CareerPage() {
  return (
    <Suspense fallback={null}>
      <CareerInner />
    </Suspense>
  );
}

/**
 * Career Mode — draft your team once, then play a 5-game "season" against
 * increasingly tough CPU opponents. Your roster carries across all games.
 * Win the championship to complete the season.
 *
 * Season structure:
 * Game 1: vs Easy CPU (Regular Season)
 * Game 2: vs Easy CPU (Regular Season)
 * Game 3: vs Medium CPU (Playoffs — First Round)
 * Game 4: vs Medium CPU (Playoffs — Semis)
 * Game 5: vs Hard CPU (Playoffs — Finals)
 */

const SEASON = [
  { name: "Regular Season G1", difficulty: "easy" as CpuDifficulty },
  { name: "Regular Season G2", difficulty: "easy" as CpuDifficulty },
  { name: "First Round", difficulty: "medium" as CpuDifficulty },
  { name: "Conference Finals", difficulty: "medium" as CpuDifficulty },
  { name: "NBA Finals", difficulty: "hard" as CpuDifficulty },
];

const POOLS = ["modern-day", "hall-of-fame", "fan-favorites", "all-stars", "champions", "goat-debate", "nba-75"];

type CareerPhase = "drafting" | "pre-game" | "result" | "season-over";

interface CareerState {
  // Draft
  pool: Player[];
  queue: Player[];
  current: Player | null;
  userBudget: number;
  cpuBudget: number;
  userRoster: Roster;

  // Season
  phase: CareerPhase;
  gameIndex: number; // 0-4
  record: { wins: number; losses: number };
  results: (SeriesResult & { opponentRoster: Roster; opponentPool: string })[];
  eliminated: boolean;

  // Draft history
  draftHistory: { player: Player; userBid: number; cpuBid: number; winner: Side; paid: number }[];
}

function emptyRoster(): Roster { return Array(ROSTER_SIZE).fill(null); }
function filledCount(roster: Roster): number { return roster.filter(Boolean).length; }

function autoPlace(roster: Roster, entry: RosterEntry): Roster {
  const next = [...roster];
  const open = roster.map((s, i) => (s === null ? i : -1)).filter((i) => i >= 0);
  if (open.length === 0) return next;
  if (open.length === 1) { next[open[0]] = entry; return next; }
  let best = open[0];
  let bestP = Infinity;
  for (const slot of open) {
    const p = penaltyForSlot(entry.player.positions, slot);
    if (p < bestP) { bestP = p; best = slot; }
  }
  next[best] = entry;
  return next;
}

function reoptimize(roster: Roster): Roster {
  const entries = roster.filter(Boolean) as RosterEntry[];
  if (entries.length < 2) return roster;
  const assignment = optimalAssignment(entries.map((e) => e.player));
  const next: Roster = Array(ROSTER_SIZE).fill(null);
  for (let slot = 0; slot < assignment.length; slot++) next[slot] = entries[assignment[slot]];
  return next;
}

/** Build a CPU roster from a random pool. */
function buildCpuRoster(poolId: string, difficulty: CpuDifficulty, seed: string): { roster: Roster; pool: string } {
  setSeed(seed);
  const players = getPool(poolId);
  const shuffled = [...players].sort(() => random("career-cpu") - 0.5).slice(0, 10);
  // CPU "drafts" by picking the best 5 players sorted by rating
  const sorted = [...shuffled].sort((a, b) => b.rating - a.rating);
  const picked = difficulty === "hard" ? sorted.slice(0, 5) : difficulty === "medium" ? sorted.slice(1, 6) : sorted.slice(2, 7);
  const roster: Roster = Array(ROSTER_SIZE).fill(null);
  const assignment = optimalAssignment(picked);
  for (let i = 0; i < assignment.length; i++) {
    const p = picked[assignment[i]];
    roster[i] = { player: p, paid: 0, userBid: 0, cpuBid: 0 };
  }
  return { roster, pool: poolId };
}

function CareerInner() {
  const params = useSearchParams();
  const startPool = params.get("category") ?? "modern-day";

  const [state, setState] = useState<CareerState | null>(null);
  const [currentSeries, setCurrentSeries] = useState<(SeriesResult & { opponentRoster: Roster; opponentPool: string }) | null>(null);
  const initRef = useRef(false);

  // Initialize draft
  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;
    setSeed(`career-${Date.now()}`);
    const players = getPool(startPool);
    const shuffled = [...players].sort(() => random("career-draft") - 0.5).slice(0, 10);
    if (shuffled.length < 10) return;
    const queue = [...shuffled];
    const current = queue.shift()!;
    setState({
      pool: shuffled, queue, current,
      userBudget: STARTING_BUDGET, cpuBudget: STARTING_BUDGET,
      userRoster: emptyRoster(),
      phase: "drafting", gameIndex: 0,
      record: { wins: 0, losses: 0 }, results: [],
      eliminated: false, draftHistory: [],
    });
  }, [startPool]);

  const bid = useCallback((amount: number) => {
    setState((prev) => {
      if (!prev || !prev.current || prev.phase !== "drafting") return prev;
      const player = prev.current;
      const cpuDecision = getCpuBid({
        player, budget: prev.cpuBudget,
        slotsRemaining: ROSTER_SIZE - filledCount(prev.userRoster), // CPU uses same logic
        opponentSlotsRemaining: ROSTER_SIZE - filledCount(prev.userRoster),
        opponentBudget: prev.userBudget,
        poolAvgRating: prev.pool.reduce((s, p) => s + p.rating, 0) / prev.pool.length,
        cpuRoster: emptyRoster(), category: startPool, difficulty: "medium",
      });
      const cpuBid = cpuDecision.passed ? 0 : cpuDecision.amount;

      let winner: Side;
      let paid: number;
      if (amount > cpuBid) { winner = "user"; paid = amount; }
      else if (cpuBid > amount) { winner = "cpu"; paid = cpuBid; }
      else { winner = random(`career-tie-${prev.draftHistory.length}`) < 0.5 ? "user" : "cpu"; paid = amount; }

      const entry: RosterEntry = { player, paid, userBid: amount, cpuBid };
      let userRoster = prev.userRoster;
      let userBudget = prev.userBudget;
      const cpuBudget = winner === "cpu" ? prev.cpuBudget - paid : prev.cpuBudget;

      if (winner === "user") { userRoster = autoPlace(userRoster, entry); userBudget -= paid; }

      const draftHistory = [...prev.draftHistory, { player, userBid: amount, cpuBid, winner, paid }];
      const userFull = filledCount(userRoster) >= ROSTER_SIZE;

      // If user roster is full, go to pre-game
      if (userFull) {
        return { ...prev, current: null, userBudget, cpuBudget,
          userRoster: reoptimize(userRoster), phase: "pre-game" as const, draftHistory };
      }

      // Auto-award remaining to user if no more queue
      const queue = [...prev.queue];
      if (queue.length === 0 || draftHistory.length >= 10) {
        // Fill remaining user slots with leftovers
        const remaining = queue.filter(() => true);
        for (const p of remaining) {
          if (filledCount(userRoster) >= ROSTER_SIZE) break;
          userRoster = autoPlace(userRoster, { player: p, paid: 0, userBid: 0, cpuBid: 0, auto: true });
        }
        return { ...prev, queue: [], current: null, userBudget, cpuBudget,
          userRoster: reoptimize(userRoster), phase: "pre-game" as const, draftHistory };
      }

      const next = queue.shift() ?? null;
      return { ...prev, queue, current: next, userBudget, cpuBudget, userRoster, draftHistory };
    });
  }, [startPool]);

  const pass = useCallback(() => bid(-1), [bid]);

  // Play the current season game
  const playGame = useCallback(() => {
    if (!state || state.phase !== "pre-game") return;
    const game = SEASON[state.gameIndex];
    const cpuPool = POOLS[Math.floor(random(`career-pool-${state.gameIndex}`) * POOLS.length)];
    const { roster: cpuRoster } = buildCpuRoster(cpuPool, game.difficulty, `career-opp-${state.gameIndex}-${Date.now()}`);
    const result = simulateSeries(state.userRoster, cpuRoster, undefined, `career-s${state.gameIndex}`);
    const fullResult = { ...result, opponentRoster: cpuRoster, opponentPool: cpuPool };
    setCurrentSeries(fullResult);

    const wins = state.record.wins + (result.winner === "user" ? 1 : 0);
    const losses = state.record.losses + (result.winner === "cpu" ? 1 : 0);
    const isEliminated = result.winner === "cpu" && state.gameIndex >= 2; // Eliminated in playoffs
    const seasonOver = state.gameIndex >= SEASON.length - 1 || isEliminated;

    setState({
      ...state,
      phase: seasonOver ? "season-over" : "result",
      record: { wins, losses },
      results: [...state.results, fullResult],
      gameIndex: state.gameIndex + 1,
      eliminated: isEliminated,
    });
  }, [state]);

  const nextGame = useCallback(() => {
    setCurrentSeries(null);
    setState((prev) => prev ? { ...prev, phase: "pre-game" } : prev);
  }, []);

  if (!state) {
    return (
      <><SiteHeader />
        <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center px-4 py-10">
          <p className="text-neutral-500">Starting your career&hellip;</p>
        </main>
      </>
    );
  }

  return (
    <><SiteHeader />
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-5 px-4 py-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-green-400">Career Mode</span>
            {state.phase !== "drafting" && (
              <span className="ml-2 text-xs text-neutral-500">
                {state.record.wins}W – {state.record.losses}L
              </span>
            )}
          </div>
          {state.phase === "drafting" && (
            <span className="text-sm font-bold text-amber-400">${state.userBudget}</span>
          )}
        </div>

        {/* Season progress bar */}
        {state.phase !== "drafting" && (
          <div className="flex gap-1">
            {SEASON.map((game, i) => {
              const result = state.results[i];
              const isCurrent = i === state.gameIndex - (state.phase === "result" || state.phase === "season-over" ? 1 : 0);
              return (
                <div
                  key={i}
                  className={`flex-1 rounded-lg border px-2 py-1.5 text-center text-[9px] font-bold ${
                    result
                      ? result.winner === "user"
                        ? "border-green-500/40 bg-green-500/10 text-green-400"
                        : "border-red-500/40 bg-red-500/10 text-red-400"
                      : isCurrent
                        ? "border-amber-500/40 bg-amber-500/10 text-amber-400"
                        : "border-neutral-800 text-neutral-600"
                  }`}
                >
                  {game.name.replace("Regular Season ", "RS ")}
                </div>
              );
            })}
          </div>
        )}

        {/* Draft phase */}
        {state.phase === "drafting" && state.current && (
          <div className="flex flex-col items-center gap-4">
            <p className="text-center text-sm text-neutral-400">
              Draft your roster for the season. This team carries through all 5 games.
            </p>
            <p className="text-xs text-neutral-500">
              Player {state.draftHistory.length + 1} of {state.pool.length}
            </p>
            <PlayerCard player={state.current} showRating size="md" />
            <BidInput
              key={state.current.id}
              budget={state.userBudget}
              opponentBudget={state.cpuBudget}
              disabled={false}
              timed={false}
              onSubmit={(amount) => bid(amount)}
              onPass={() => pass()}
            />
          </div>
        )}

        {/* Pre-game: show matchup and play button */}
        {state.phase === "pre-game" && (
          <div className="flex flex-col items-center gap-4">
            <div className="rounded-2xl border border-green-500/30 bg-green-500/5 px-6 py-5 text-center">
              <p className="text-xs font-bold uppercase tracking-widest text-green-400">
                {SEASON[state.gameIndex].name}
              </p>
              <p className="mt-2 text-sm text-neutral-400">
                vs {SEASON[state.gameIndex].difficulty.toUpperCase()} CPU
              </p>
              <button
                onClick={playGame}
                className="mt-4 rounded-xl bg-green-500 px-6 py-2.5 text-sm font-bold text-black transition hover:bg-green-400 active:scale-[0.98]"
              >
                Play Series
              </button>
            </div>
          </div>
        )}

        {/* Series result */}
        {(state.phase === "result" || state.phase === "season-over") && currentSeries && (
          <div className="flex flex-col items-center gap-4">
            <div className={`rounded-2xl border px-6 py-5 text-center ${
              currentSeries.winner === "user" ? "border-green-500/40 bg-green-500/5" : "border-red-500/40 bg-red-500/5"
            }`}>
              <p className="text-xs font-bold uppercase tracking-widest text-neutral-400">
                {SEASON[state.gameIndex - 1]?.name}
              </p>
              <p className="mt-1 text-3xl font-extrabold text-white">
                {currentSeries.userWins} – {currentSeries.cpuWins}
              </p>
              <p className={`mt-1 text-lg font-bold ${currentSeries.winner === "user" ? "text-green-400" : "text-red-400"}`}>
                {currentSeries.winner === "user" ? "Series Win!" : "Series Loss"}
              </p>
            </div>

            <div className="flex flex-wrap justify-center gap-2">
              {currentSeries.games.map((g) => (
                <div
                  key={g.game}
                  className={`rounded-xl border px-3 py-1.5 text-center ${
                    g.userWin ? "border-green-500/40 bg-green-500/5" : "border-neutral-800 bg-neutral-900/40"
                  }`}
                >
                  <p className="text-[9px] font-bold text-neutral-500">G{g.game}</p>
                  <p className="font-mono text-xs font-bold text-white">{g.userScore}–{g.cpuScore}</p>
                </div>
              ))}
            </div>

            {state.phase === "result" && (
              <button
                onClick={nextGame}
                className="rounded-xl bg-green-500 px-5 py-2.5 text-sm font-bold text-black transition hover:bg-green-400"
              >
                Next: {SEASON[state.gameIndex]?.name}
              </button>
            )}

            {state.phase === "season-over" && (
              <div className="flex flex-col items-center gap-3">
                {!state.eliminated && state.record.wins === SEASON.length ? (
                  <p className="text-2xl font-extrabold text-amber-400">🏆 Champion! 🏆</p>
                ) : state.eliminated ? (
                  <p className="text-sm text-neutral-400">
                    Eliminated in the {SEASON[state.gameIndex - 1]?.name}
                  </p>
                ) : (
                  <p className="text-sm text-neutral-400">
                    Season complete: {state.record.wins}W – {state.record.losses}L
                  </p>
                )}

                {/* Save career result */}
                {(() => {
                  const lastResult = state.results[state.results.length - 1];
                  const cpuRoster = lastResult?.opponentRoster ?? emptyRoster();
                  return (
                    <ModeSaveIndicator
                      params={{
                        mode: "career",
                        category: startPool,
                        userRoster: serializeModeRoster(state.userRoster, ["PG", "SG", "SF", "PF", "C"]),
                        cpuRoster: serializeModeRoster(cpuRoster, ["PG", "SG", "SF", "PF", "C"]),
                        userAvgRating: teamStrength(state.userRoster),
                        cpuAvgRating: teamStrength(cpuRoster),
                        seriesResult: `${state.record.wins}-${state.record.losses}`,
                        userWon: !state.eliminated && state.record.wins === SEASON.length,
                      }}
                    />
                  );
                })()}

                <div className="flex gap-3">
                  <button
                    // Full navigation: a same-route push keeps the finished draft mounted.
                    onClick={() => { window.location.href = `/career?category=${startPool}&t=${Date.now()}`; }}
                    className="rounded-xl bg-green-500 px-5 py-2.5 text-sm font-bold text-black transition hover:bg-green-400"
                  >
                    New Season
                  </button>
                  <Link
                    href="/"
                    className="rounded-xl border border-neutral-700 bg-neutral-800 px-5 py-2.5 text-sm font-bold text-neutral-300 transition hover:bg-neutral-700"
                  >
                    Home
                  </Link>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Your roster */}
        <div>
          <h3 className="mb-1.5 text-xs font-bold text-neutral-400">
            Your Roster {state.phase !== "drafting" && `(${state.record.wins}W – ${state.record.losses}L)`}
          </h3>
          <div className="flex flex-col gap-1.5">
            {state.userRoster.map((entry, i) => (
              <RosterSlot key={i} entry={entry} index={i} />
            ))}
          </div>
        </div>
      </main>
    </>
  );
}
