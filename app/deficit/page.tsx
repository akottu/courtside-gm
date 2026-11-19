"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import BidInput from "@/components/BidInput";
import ModeSaveIndicator from "@/components/ModeSaveIndicator";
import PlayerCard from "@/components/PlayerCard";
import RosterSlot from "@/components/RosterSlot";
import SiteHeader from "@/components/SiteHeader";
import { getCpuBid } from "@/lib/cpu";
import { serializeModeRoster } from "@/lib/modeSave";
import { optimalAssignment, penaltyForSlot } from "@/lib/positionPenalty";
import { drawPool, poolName } from "@/lib/pools";
import { pickRandomPool } from "@/lib/randomPool";
import { setSeed, random } from "@/lib/rng";
import { simulateSeries, teamStrength, type SeriesResult } from "@/lib/simulation";
import type { Player, RosterEntry, Roster, Side } from "@/lib/types";
import { ROSTER_SIZE } from "@/lib/types";

export default function DeficitPage() {
  return (
    <Suspense fallback={null}>
      <DeficitInner />
    </Suspense>
  );
}

const CPU_BUDGET = 25;

type Phase = "bidding" | "done";

interface DeficitState {
  pool: Player[];
  queue: Player[];
  current: Player | null;
  userBudget: number;
  cpuBudget: number;
  startingBudget: number; // what the user started with (for display)
  userRoster: Roster;
  cpuRoster: Roster;
  phase: Phase;
  poolId: string;
  history: { player: Player; userBid: number; cpuBid: number; winner: Side; paid: number }[];
}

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

function DeficitInner() {
  const [state, setState] = useState<DeficitState | null>(null);
  const [series, setSeries] = useState<SeriesResult | null>(null);
  const initRef = useRef(false);

  // Initialize
  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;

    setSeed(`deficit-${Date.now()}`);
    const poolId = pickRandomPool();
    const pool = drawPool(poolId);
    const queue = [...pool];
    const current = queue.shift()!;

    // Random user budget between 10 and 20
    const userBudget = 10 + Math.floor(random("deficit-budget") * 11); // 10-20

    setState({
      pool, queue, current,
      userBudget,
      cpuBudget: CPU_BUDGET,
      startingBudget: userBudget,
      userRoster: emptyRoster(),
      cpuRoster: emptyRoster(),
      phase: "bidding",
      poolId,
      history: [],
    });
  }, []);

  const bid = useCallback((amount: number) => {
    setState((prev) => {
      if (!prev || !prev.current || prev.phase !== "bidding") return prev;
      const player = prev.current;
      const cpuDecision = getCpuBid({
        player,
        budget: prev.cpuBudget,
        slotsRemaining: ROSTER_SIZE - filledCount(prev.cpuRoster),
        opponentSlotsRemaining: ROSTER_SIZE - filledCount(prev.userRoster),
        opponentBudget: prev.userBudget,
        poolAvgRating: prev.pool.reduce((s, p) => s + p.rating, 0) / prev.pool.length,
        cpuRoster: prev.cpuRoster,
        category: prev.poolId,
        difficulty: "starter",
      });
      const cpuBid = cpuDecision.passed ? 0 : cpuDecision.amount;
      const userBid = amount;

      let winner: Side;
      let paid: number;
      if (userBid > cpuBid) { winner = "user"; paid = userBid; }
      else if (cpuBid > userBid) { winner = "cpu"; paid = cpuBid; }
      else { winner = random(`def-tie-${prev.history.length}`) < 0.5 ? "user" : "cpu"; paid = userBid; }

      const entry: RosterEntry = { player, paid, userBid, cpuBid };
      let userRoster = prev.userRoster;
      let cpuRoster = prev.cpuRoster;
      let userBudget = prev.userBudget;
      let cpuBudget = prev.cpuBudget;

      if (winner === "user") { userRoster = autoPlace(userRoster, entry); userBudget -= paid; }
      else { cpuRoster = autoPlace(cpuRoster, entry); cpuBudget -= paid; }

      const history = [...prev.history, { player, userBid, cpuBid, winner, paid }];
      const userFull = filledCount(userRoster) >= ROSTER_SIZE;
      const cpuFull = filledCount(cpuRoster) >= ROSTER_SIZE;

      if (userFull && cpuFull) {
        return { ...prev, current: null, userBudget, cpuBudget, userRoster: reoptimize(userRoster), cpuRoster: reoptimize(cpuRoster), phase: "done", history };
      }

      // Auto-award remaining
      const queue = [...prev.queue];
      if (userFull || cpuFull) {
        const side: Side = userFull ? "cpu" : "user";
        while (queue.length > 0 && (side === "user" ? filledCount(userRoster) : filledCount(cpuRoster)) < ROSTER_SIZE) {
          const p = queue.shift()!;
          const autoEntry: RosterEntry = { player: p, paid: 0, userBid: 0, cpuBid: 0, auto: true };
          if (side === "user") userRoster = autoPlace(userRoster, autoEntry);
          else cpuRoster = autoPlace(cpuRoster, autoEntry);
          history.push({ player: p, userBid: 0, cpuBid: 0, winner: side, paid: 0 });
        }
        return { ...prev, queue: [], current: null, userBudget, cpuBudget, userRoster: reoptimize(userRoster), cpuRoster: reoptimize(cpuRoster), phase: "done", history };
      }

      const next = queue.shift() ?? null;
      return { ...prev, queue, current: next, userBudget, cpuBudget, userRoster, cpuRoster, history };
    });
  }, []);

  const pass = useCallback(() => bid(0), [bid]);

  // Simulate
  useEffect(() => {
    if (!state || state.phase !== "done" || series) return;
    setSeries(simulateSeries(state.userRoster, state.cpuRoster, state.poolId, `deficit-sim`));
  }, [state, series]);

  if (!state) {
    return (
      <>
        <SiteHeader />
        <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center gap-4 px-4 py-10">
          <p className="text-neutral-500">Setting up the deficit&hellip;</p>
        </main>
      </>
    );
  }

  const last = state.history.length > 0 ? state.history[state.history.length - 1] : null;
  const deficit = CPU_BUDGET - state.startingBudget;

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-5 px-4 py-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-red-400">📉 Deficit Draft</span>
            <span className="ml-2 text-xs text-neutral-500">{poolName(state.poolId)}</span>
          </div>
          <div className="flex gap-4 text-sm font-bold">
            <span className="text-amber-400">${state.userBudget}</span>
            <span className="text-neutral-500">CPU ${state.cpuBudget}</span>
          </div>
        </div>

        {/* Deficit info */}
        <div className="rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-2.5 text-center">
          <p className="text-xs text-red-300">
            You start with <span className="font-bold text-red-400">${state.startingBudget}</span> vs CPU&rsquo;s <span className="font-bold text-neutral-300">${CPU_BUDGET}</span>
            {" "}— <span className="font-bold text-red-400">${deficit} deficit</span>
          </p>
        </div>

        {/* Bidding */}
        {state.phase === "bidding" && state.current && (
          <div className="flex flex-col items-center gap-4">
            {last && (
              <p className="w-full rounded-xl border border-neutral-800 bg-neutral-900/60 px-3 py-2 text-center text-xs text-neutral-400">
                {last.player.name}: you ${last.userBid}, CPU ${last.cpuBid} →{" "}
                <span className={last.winner === "user" ? "font-bold text-amber-400" : "font-bold text-neutral-300"}>
                  {last.winner === "user" ? "yours" : "CPU's"} for ${last.paid}
                </span>
              </p>
            )}
            <p className="text-xs text-neutral-500">
              Player {state.history.length + 1} of {state.pool.length}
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

        {/* Rosters */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <h3 className="mb-1.5 text-xs font-bold text-neutral-400">Your Roster</h3>
            <div className="flex flex-col gap-1.5">
              {state.userRoster.map((entry, i) => (
                <RosterSlot key={i} entry={entry} index={i} />
              ))}
            </div>
          </div>
          <div>
            <h3 className="mb-1.5 text-xs font-bold text-neutral-400">CPU Roster</h3>
            <div className="flex flex-col gap-1.5">
              {state.cpuRoster.map((entry, i) => (
                <RosterSlot key={i} entry={entry} index={i} />
              ))}
            </div>
          </div>
        </div>

        {/* Results */}
        {state.phase === "done" && series && (
          <div className="flex flex-col items-center gap-4">
            <div className={`rounded-2xl border px-6 py-5 text-center ${
              series.winner === "user" ? "border-green-500/40 bg-green-500/5" : "border-red-500/40 bg-red-500/5"
            }`}>
              <p className="text-xs font-bold uppercase tracking-widest text-neutral-400">
                ${state.startingBudget} vs ${CPU_BUDGET} · ${deficit} deficit
              </p>
              <p className="mt-1 text-3xl font-extrabold text-white">
                {series.userWins} – {series.cpuWins}
              </p>
              <p className={`mt-1 text-lg font-bold ${series.winner === "user" ? "text-green-400" : "text-red-400"}`}>
                {series.winner === "user" ? "Underdog wins!" : "Deficit too deep"}
              </p>
            </div>

            <div className="flex flex-wrap justify-center gap-2">
              {series.games.map((g) => (
                <div
                  key={g.game}
                  className={`rounded-xl border px-3 py-1.5 text-center ${
                    g.userWin ? "border-amber-500/40 bg-amber-500/5" : "border-neutral-800 bg-neutral-900/40"
                  }`}
                >
                  <p className="text-[9px] font-bold text-neutral-500">G{g.game}</p>
                  <p className="font-mono text-xs font-bold text-white">{g.userScore}–{g.cpuScore}</p>
                </div>
              ))}
            </div>

            <div className="flex gap-6 text-xs text-neutral-400">
              <span>Your team: {teamStrength(state.userRoster).toFixed(1)}</span>
              <span>CPU team: {teamStrength(state.cpuRoster).toFixed(1)}</span>
            </div>

            <ModeSaveIndicator
              params={{
                mode: "gauntlet", // reuse gauntlet mode for now
                category: state.poolId,
                userRoster: serializeModeRoster(state.userRoster, ["PG", "SG", "SF", "PF", "C"]),
                cpuRoster: serializeModeRoster(state.cpuRoster, ["PG", "SG", "SF", "PF", "C"]),
                userAvgRating: teamStrength(state.userRoster),
                cpuAvgRating: teamStrength(state.cpuRoster),
                seriesResult: `${Math.max(series.userWins, series.cpuWins)}-${Math.min(series.userWins, series.cpuWins)}`,
                userWon: series.winner === "user",
              }}
            />

            <div className="flex gap-3">
              <button
                onClick={() => window.location.reload()}
                className="rounded-xl bg-red-500 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-red-400"
              >
                New Deficit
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

        {/* Draft log */}
        {state.history.length > 0 && state.phase === "bidding" && (
          <details className="rounded-xl border border-neutral-800 bg-neutral-900/40 px-4 py-3">
            <summary className="cursor-pointer text-xs font-bold uppercase tracking-widest text-neutral-500">
              Draft log
            </summary>
            <ol className="mt-2 flex flex-col gap-0.5 text-[11px] text-neutral-400">
              {state.history.map((h, i) => (
                <li key={i}>
                  <span className="font-mono text-neutral-600">{i + 1}.</span>{" "}
                  {h.player.name} → {h.winner === "user" ? "You" : "CPU"} for ${h.paid}
                  {h.paid === 0 && " (free)"}
                </li>
              ))}
            </ol>
          </details>
        )}
      </main>
    </>
  );
}
