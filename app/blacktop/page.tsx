"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import BidInput from "@/components/BidInput";
import ModeSaveIndicator from "@/components/ModeSaveIndicator";
import PlayerCard from "@/components/PlayerCard";
import PlayerSilhouette from "@/components/PlayerSilhouette";
import SiteHeader from "@/components/SiteHeader";
import { useAuth } from "@/lib/AuthContext";
import {
  BLACKTOP_BUDGET,
  BLACKTOP_POOL_SIZE,
  BLACKTOP_POSITIONS,
  BLACKTOP_POSITION_LABELS,
  BLACKTOP_ROSTER_SIZE,
  blacktopPenalty,
  blacktopTeamStrength,
  optimalBlacktopAssignment,
  simulateBlacktopSeries,
  type BlacktopSeriesResult,
} from "@/lib/blacktop";
import { serializeModeRoster } from "@/lib/modeSave";
import { getCpuBid } from "@/lib/cpu";
import { getPool, poolName } from "@/lib/pools";
import { pickRandomPool } from "@/lib/randomPool";
import { setSeed, random } from "@/lib/rng";
import { getTier } from "@/lib/tiers";
import type { Player, RosterEntry, Side } from "@/lib/types";

export default function BlacktopPage() {
  return (
    <Suspense fallback={null}>
      <BlacktopInner />
    </Suspense>
  );
}

type Phase = "bidding" | "revealing" | "done";

interface BtState {
  pool: Player[];
  queue: Player[];
  current: Player | null;
  userBudget: number;
  cpuBudget: number;
  userRoster: (RosterEntry | null)[];
  cpuRoster: (RosterEntry | null)[];
  phase: Phase;
  history: { player: Player; userBid: number; cpuBid: number; winner: Side; paid: number }[];
}

function emptyRoster(): (RosterEntry | null)[] {
  return Array(BLACKTOP_ROSTER_SIZE).fill(null);
}

function filledCount(roster: (RosterEntry | null)[]): number {
  return roster.filter(Boolean).length;
}

/** Place a player into the best-fit slot on the blacktop roster. */
function autoPlace(roster: (RosterEntry | null)[], entry: RosterEntry): (RosterEntry | null)[] {
  const next = [...roster];
  // Find open slots
  const open = roster.map((s, i) => (s === null ? i : -1)).filter((i) => i >= 0);
  if (open.length === 0) return next;
  if (open.length === 1) {
    next[open[0]] = entry;
    return next;
  }
  // Pick slot with lowest penalty
  let bestSlot = open[0];
  let bestPenalty = Infinity;
  for (const slot of open) {
    const p = blacktopPenalty(entry.player.positions, slot);
    if (p < bestPenalty) {
      bestPenalty = p;
      bestSlot = slot;
    }
  }
  next[bestSlot] = entry;
  return next;
}

/** Re-optimize roster positions at end of draft. */
function reoptimize(roster: (RosterEntry | null)[]): (RosterEntry | null)[] {
  const players = roster.filter(Boolean).map((e) => e!);
  if (players.length < 2) return roster;
  const assignment = optimalBlacktopAssignment(players.map((e) => e.player));
  const next: (RosterEntry | null)[] = Array(BLACKTOP_ROSTER_SIZE).fill(null);
  for (let slot = 0; slot < assignment.length; slot++) {
    next[slot] = players[assignment[slot]];
  }
  return next;
}

function BlacktopInner() {
  const router = useRouter();
  const params = useSearchParams();
  const [categoryParam] = useState(() => params.get("category") ?? pickRandomPool());
  const cat = poolName(categoryParam);
  useAuth(); // ensure auth context is loaded

  const [state, setState] = useState<BtState | null>(null);
  const [series, setSeries] = useState<BlacktopSeriesResult | null>(null);
  const initRef = useRef(false);

  // Initialize draft
  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;

    setSeed(`blacktop-${Date.now()}`);
    const allPlayers = getPool(categoryParam);
    // Shuffle and take 6 for a 3v3 draft
    const shuffled = [...allPlayers].sort(() => random("bt-shuffle") - 0.5);
    const pool = shuffled.slice(0, BLACKTOP_POOL_SIZE);
    if (pool.length < BLACKTOP_POOL_SIZE) {
      router.replace("/");
      return;
    }
    const queue = [...pool];
    const current = queue.shift()!;
    setState({
      pool,
      queue,
      current,
      userBudget: BLACKTOP_BUDGET,
      cpuBudget: BLACKTOP_BUDGET,
      userRoster: emptyRoster(),
      cpuRoster: emptyRoster(),
      phase: "bidding",
      history: [],
    });
  }, [categoryParam, router]);

  const catRef = useRef(categoryParam);
  catRef.current = categoryParam;

  const bid = useCallback((amount: number) => {
    setState((prev) => {
      if (!prev || !prev.current || prev.phase !== "bidding") return prev;
      const player = prev.current;
      // CPU bids
      const cpuDecision = getCpuBid({
        player,
        budget: prev.cpuBudget,
        slotsRemaining: BLACKTOP_ROSTER_SIZE - filledCount(prev.cpuRoster),
        opponentSlotsRemaining: BLACKTOP_ROSTER_SIZE - filledCount(prev.userRoster),
        opponentBudget: prev.userBudget,
        poolAvgRating: prev.pool.reduce((s, p) => s + p.rating, 0) / prev.pool.length,
        cpuRoster: prev.cpuRoster,
        category: catRef.current,
        difficulty: "medium",
      });
      const cpuBid = cpuDecision.passed ? 0 : cpuDecision.amount;
      const userBid = amount;

      let winner: Side;
      let paid: number;
      if (userBid > cpuBid) {
        winner = "user";
        paid = userBid;
      } else if (cpuBid > userBid) {
        winner = "cpu";
        paid = cpuBid;
      } else {
        // Tie: coin flip
        winner = random(`bt-tie-${prev.history.length}`) < 0.5 ? "user" : "cpu";
        paid = userBid;
      }

      const entry: RosterEntry = { player, paid, userBid, cpuBid };
      let userRoster = prev.userRoster;
      let cpuRoster = prev.cpuRoster;
      let userBudget = prev.userBudget;
      let cpuBudget = prev.cpuBudget;

      if (winner === "user") {
        userRoster = autoPlace(userRoster, entry);
        userBudget -= paid;
      } else {
        cpuRoster = autoPlace(cpuRoster, entry);
        cpuBudget -= paid;
      }

      const history = [...prev.history, { player, userBid, cpuBid, winner, paid }];

      // Check if draft is done
      const userFull = filledCount(userRoster) >= BLACKTOP_ROSTER_SIZE;
      const cpuFull = filledCount(cpuRoster) >= BLACKTOP_ROSTER_SIZE;

      if (userFull && cpuFull) {
        return {
          ...prev,
          current: null,
          userBudget,
          cpuBudget,
          userRoster: reoptimize(userRoster),
          cpuRoster: reoptimize(cpuRoster),
          phase: "done",
          history,
        };
      }

      // Auto-award remaining if one side is full
      const queue = [...prev.queue];
      if (userFull || cpuFull) {
        const side = userFull ? "cpu" : "user";
        while (queue.length > 0 && (side === "user" ? filledCount(userRoster) : filledCount(cpuRoster)) < BLACKTOP_ROSTER_SIZE) {
          const p = queue.shift()!;
          const autoEntry: RosterEntry = { player: p, paid: 0, userBid: 0, cpuBid: 0, auto: true };
          if (side === "user") userRoster = autoPlace(userRoster, autoEntry);
          else cpuRoster = autoPlace(cpuRoster, autoEntry);
          history.push({ player: p, userBid: 0, cpuBid: 0, winner: side, paid: 0 });
        }
        return {
          ...prev,
          queue: [],
          current: null,
          userBudget,
          cpuBudget,
          userRoster: reoptimize(userRoster),
          cpuRoster: reoptimize(cpuRoster),
          phase: "done",
          history,
        };
      }

      // Next player
      const next = queue.shift() ?? null;
      return {
        ...prev,
        queue,
        current: next,
        userBudget,
        cpuBudget,
        userRoster,
        cpuRoster,
        phase: next ? "bidding" : "done",
        history,
      };
    });
  }, []);

  const pass = useCallback(() => bid(0), [bid]);

  // Simulate series once draft is done
  useEffect(() => {
    if (!state || state.phase !== "done" || series) return;
    const result = simulateBlacktopSeries(state.userRoster, state.cpuRoster);
    setSeries(result);
  }, [state, series]);

  // Loading
  if (!state) {
    return (
      <>
        <SiteHeader />
        <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center gap-4 px-4 py-10">
          <p className="text-neutral-500">Setting up the court&hellip;</p>
        </main>
      </>
    );
  }

  const last = state.history.length > 0 ? state.history[state.history.length - 1] : null;

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-6 px-4 py-6">
        {/* Header bar */}
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-amber-400">Blacktop 3v3</span>
            <span className="ml-2 text-xs text-neutral-500">{cat}</span>
          </div>
          <div className="flex gap-4 text-sm font-bold">
            <span className="text-amber-400">${state.userBudget}</span>
            <span className="text-neutral-500">CPU ${state.cpuBudget}</span>
          </div>
        </div>

        {/* Draft center */}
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

        {/* Rosters side by side — below the bidding */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <h3 className="mb-1.5 text-xs font-bold text-neutral-400">Your Squad</h3>
            {state.userRoster.map((entry, i) => (
              <div
                key={i}
                className={`mb-1.5 rounded-xl border px-3 py-2 ${
                  entry ? "border-neutral-800 bg-neutral-900/60" : "border-dashed border-neutral-800 bg-neutral-950/40"
                }`}
              >
                <span className="text-[10px] font-bold uppercase text-neutral-600">
                  {BLACKTOP_POSITION_LABELS[BLACKTOP_POSITIONS[i]]}
                </span>
                {entry ? (
                  <div className="flex items-center gap-2">
                    <PlayerSilhouette teams={entry.player.teams} number={entry.player.number} name={entry.player.name} className="h-8 w-8" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-white">{entry.player.name}</p>
                      <p className="text-[10px] text-neutral-500">${entry.paid}</p>
                    </div>
                    <span className="text-xs font-bold" style={{ color: getTier(entry.player.rating).color }}>
                      {entry.player.rating}
                    </span>
                  </div>
                ) : (
                  <p className="text-xs text-neutral-600">Open</p>
                )}
              </div>
            ))}
          </div>
          <div>
            <h3 className="mb-1.5 text-xs font-bold text-neutral-400">CPU Squad</h3>
            {state.cpuRoster.map((entry, i) => (
              <div
                key={i}
                className={`mb-1.5 rounded-xl border px-3 py-2 ${
                  entry ? "border-neutral-800 bg-neutral-900/60" : "border-dashed border-neutral-800 bg-neutral-950/40"
                }`}
              >
                <span className="text-[10px] font-bold uppercase text-neutral-600">
                  {BLACKTOP_POSITION_LABELS[BLACKTOP_POSITIONS[i]]}
                </span>
                {entry ? (
                  <div className="flex items-center gap-2">
                    <PlayerSilhouette teams={entry.player.teams} number={entry.player.number} name={entry.player.name} className="h-8 w-8" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-white">{entry.player.name}</p>
                      <p className="text-[10px] text-neutral-500">${entry.paid}</p>
                    </div>
                    <span className="text-xs font-bold" style={{ color: getTier(entry.player.rating).color }}>
                      {entry.player.rating}
                    </span>
                  </div>
                ) : (
                  <p className="text-xs text-neutral-600">Open</p>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Results */}
        {state.phase === "done" && series && (
          <div className="flex flex-col items-center gap-4">
            <div className="rounded-2xl border border-amber-500/40 bg-amber-500/5 px-6 py-5 text-center">
              <p className="text-xs font-bold uppercase tracking-widest text-amber-400">Best of 3</p>
              <p className="mt-1 text-3xl font-extrabold text-white">
                {series.userWins} – {series.cpuWins}
              </p>
              <p className={`mt-1 text-lg font-bold ${series.winner === "user" ? "text-amber-400" : "text-red-400"}`}>
                {series.winner === "user" ? "You win!" : "CPU wins"}
              </p>
            </div>

            {/* Game scores */}
            <div className="flex gap-3">
              {series.games.map((g) => (
                <div
                  key={g.game}
                  className={`rounded-xl border px-4 py-2 text-center ${
                    g.userWin ? "border-amber-500/40 bg-amber-500/5" : "border-neutral-800 bg-neutral-900/40"
                  }`}
                >
                  <p className="text-[10px] font-bold text-neutral-500">Game {g.game}</p>
                  <p className="font-mono text-sm font-bold text-white">
                    {g.userScore}–{g.cpuScore}
                  </p>
                </div>
              ))}
            </div>

            {/* Team strengths */}
            <div className="flex gap-6 text-xs text-neutral-400">
              <span>Your team: {blacktopTeamStrength(state.userRoster).toFixed(1)}</span>
              <span>CPU team: {blacktopTeamStrength(state.cpuRoster).toFixed(1)}</span>
            </div>

            {/* Save game */}
            <ModeSaveIndicator
              params={{
                mode: "blacktop",
                category: categoryParam,
                userRoster: serializeModeRoster(state.userRoster, BLACKTOP_POSITIONS.map((p) => BLACKTOP_POSITION_LABELS[p])),
                cpuRoster: serializeModeRoster(state.cpuRoster, BLACKTOP_POSITIONS.map((p) => BLACKTOP_POSITION_LABELS[p])),
                userAvgRating: blacktopTeamStrength(state.userRoster),
                cpuAvgRating: blacktopTeamStrength(state.cpuRoster),
                seriesResult: `${Math.max(series.userWins, series.cpuWins)}-${Math.min(series.userWins, series.cpuWins)}`,
                userWon: series.winner === "user",
              }}
            />

            {/* Play again / home */}
            <div className="flex gap-3">
              <Link
                href={`/blacktop?category=${categoryParam}&t=${Date.now()}`}
                className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-black transition hover:bg-amber-400"
              >
                Run it back
              </Link>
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
        {state.history.length > 0 && (
          <details className="rounded-xl border border-neutral-800 bg-neutral-900/40 px-4 py-3">
            <summary className="cursor-pointer text-xs font-bold uppercase tracking-widest text-neutral-500">
              Draft log
            </summary>
            <ol className="mt-2 flex flex-col gap-1 text-xs text-neutral-400">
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
