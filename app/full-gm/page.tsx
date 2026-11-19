"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import BidInput from "@/components/BidInput";
import ModeSaveIndicator from "@/components/ModeSaveIndicator";
import PlayerCard from "@/components/PlayerCard";
import PlayerSilhouette from "@/components/PlayerSilhouette";
import SiteHeader from "@/components/SiteHeader";
import { getCpuBid } from "@/lib/cpu";
import {
  GM_BUDGET,
  GM_POOL_SIZE,
  GM_POSITIONS,
  GM_POSITION_LABELS,
  GM_ROSTER_SIZE,
  GM_SLOT_WEIGHTS,
  designateStars,
  gmPenalty,
  gmTeamStrength,
  optimalGmAssignment,
  simulateGmSeries,
  type GmSeriesResult,
  type StarDesignation,
} from "@/lib/fullGm";
import { serializeModeRoster } from "@/lib/modeSave";
import { getPool, poolName } from "@/lib/pools";
import { setSeed, random } from "@/lib/rng";
import { getTier } from "@/lib/tiers";
import type { Player, RosterEntry, Side } from "@/lib/types";

export default function FullGmPage() {
  return (
    <Suspense fallback={null}>
      <FullGmInner />
    </Suspense>
  );
}

type Phase = "bidding" | "done";

interface GmState {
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
  return Array(GM_ROSTER_SIZE).fill(null);
}

function filledCount(roster: (RosterEntry | null)[]): number {
  return roster.filter(Boolean).length;
}

/** Place a player into the best-fit open slot. Starters use position, bench fills by order. */
function autoPlace(roster: (RosterEntry | null)[], entry: RosterEntry): (RosterEntry | null)[] {
  const next = [...roster];
  const open = roster.map((s, i) => (s === null ? i : -1)).filter((i) => i >= 0);
  if (open.length === 0) return next;
  if (open.length === 1) {
    next[open[0]] = entry;
    return next;
  }
  // For starters (slots 0-4), pick best position fit
  const starterOpen = open.filter((i) => i < 5);
  if (starterOpen.length > 0) {
    let bestSlot = starterOpen[0];
    let bestPenalty = Infinity;
    for (const slot of starterOpen) {
      const p = gmPenalty(entry.player.positions, slot);
      if (p < bestPenalty) {
        bestPenalty = p;
        bestSlot = slot;
      }
    }
    next[bestSlot] = entry;
    return next;
  }
  // For bench (slots 5+), just fill the first open
  next[open[0]] = entry;
  return next;
}

/** Re-optimize roster at end of draft. */
function reoptimize(roster: (RosterEntry | null)[]): (RosterEntry | null)[] {
  const players = roster.filter(Boolean).map((e) => e!);
  if (players.length < 2) return roster;
  const assignment = optimalGmAssignment(players.map((e) => e.player));
  const next: (RosterEntry | null)[] = Array(GM_ROSTER_SIZE).fill(null);
  for (let slot = 0; slot < assignment.length && slot < GM_ROSTER_SIZE; slot++) {
    if (assignment[slot] !== undefined && assignment[slot] >= 0) {
      next[slot] = players[assignment[slot]];
    }
  }
  return next;
}

function FullGmInner() {
  const router = useRouter();
  const params = useSearchParams();
  const categoryParam = params.get("category") ?? "modern-day";
  const cat = poolName(categoryParam);

  const [state, setState] = useState<GmState | null>(null);
  const [series, setSeries] = useState<GmSeriesResult | null>(null);
  const [rosterTab, setRosterTab] = useState<"mine" | "opp">("mine");
  const initRef = useRef(false);
  const catRef = useRef(categoryParam);
  catRef.current = categoryParam;

  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;

    setSeed(`fullgm-${Date.now()}`);
    const allPlayers = getPool(categoryParam);
    const shuffled = [...allPlayers].sort(() => random("gm-shuffle") - 0.5);
    const pool = shuffled.slice(0, GM_POOL_SIZE);
    if (pool.length < GM_POOL_SIZE) {
      // Pool too small — try legends which is big
      router.replace("/full-gm?category=legends");
      return;
    }
    const queue = [...pool];
    const current = queue.shift()!;
    setState({
      pool,
      queue,
      current,
      userBudget: GM_BUDGET,
      cpuBudget: GM_BUDGET,
      userRoster: emptyRoster(),
      cpuRoster: emptyRoster(),
      phase: "bidding",
      history: [],
    });
  }, [categoryParam, router]);

  const bid = useCallback((amount: number) => {
    setState((prev) => {
      if (!prev || !prev.current || prev.phase !== "bidding") return prev;
      const player = prev.current;
      const cpuDecision = getCpuBid({
        player,
        budget: prev.cpuBudget,
        slotsRemaining: GM_ROSTER_SIZE - filledCount(prev.cpuRoster),
        opponentSlotsRemaining: GM_ROSTER_SIZE - filledCount(prev.userRoster),
        opponentBudget: prev.userBudget,
        poolAvgRating: prev.pool.reduce((s, p) => s + p.rating, 0) / prev.pool.length,
        cpuRoster: prev.cpuRoster,
        category: catRef.current,
        difficulty: "all-star",
      });
      const cpuBid = cpuDecision.passed ? 0 : cpuDecision.amount;
      const userBid = amount;

      let winner: Side;
      let paid: number;
      if (userBid > cpuBid) { winner = "user"; paid = userBid; }
      else if (cpuBid > userBid) { winner = "cpu"; paid = cpuBid; }
      else { winner = random(`gm-tie-${prev.history.length}`) < 0.5 ? "user" : "cpu"; paid = userBid; }

      const entry: RosterEntry = { player, paid, userBid, cpuBid };
      let userRoster = prev.userRoster;
      let cpuRoster = prev.cpuRoster;
      let userBudget = prev.userBudget;
      let cpuBudget = prev.cpuBudget;

      if (winner === "user") { userRoster = autoPlace(userRoster, entry); userBudget -= paid; }
      else { cpuRoster = autoPlace(cpuRoster, entry); cpuBudget -= paid; }

      const history = [...prev.history, { player, userBid, cpuBid, winner, paid }];
      const userFull = filledCount(userRoster) >= GM_ROSTER_SIZE;
      const cpuFull = filledCount(cpuRoster) >= GM_ROSTER_SIZE;

      if (userFull && cpuFull) {
        return { ...prev, current: null, userBudget, cpuBudget, userRoster: reoptimize(userRoster), cpuRoster: reoptimize(cpuRoster), phase: "done" as const, history };
      }

      // Auto-award remaining if one side is full
      const queue = [...prev.queue];
      if (userFull || cpuFull) {
        const side = userFull ? "cpu" : "user";
        while (queue.length > 0 && (side === "user" ? filledCount(userRoster) : filledCount(cpuRoster)) < GM_ROSTER_SIZE) {
          const p = queue.shift()!;
          const autoEntry: RosterEntry = { player: p, paid: 0, userBid: 0, cpuBid: 0, auto: true };
          if (side === "user") userRoster = autoPlace(userRoster, autoEntry);
          else cpuRoster = autoPlace(cpuRoster, autoEntry);
          history.push({ player: p, userBid: 0, cpuBid: 0, winner: side, paid: 0 });
        }
        return { ...prev, queue: [], current: null, userBudget, cpuBudget, userRoster: reoptimize(userRoster), cpuRoster: reoptimize(cpuRoster), phase: "done" as const, history };
      }

      const next = queue.shift() ?? null;
      return { ...prev, queue, current: next, userBudget, cpuBudget, userRoster, cpuRoster, phase: next ? "bidding" as const : "done" as const, history };
    });
  }, []);

  const pass = useCallback(() => bid(0), [bid]);

  useEffect(() => {
    if (!state || state.phase !== "done" || series) return;
    const result = simulateGmSeries(state.userRoster, state.cpuRoster);
    setSeries(result);
  }, [state, series]);

  if (!state) {
    return (
      <>
        <SiteHeader />
        <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center gap-4 px-4 py-10">
          <p className="text-neutral-500">Building the front office&hellip;</p>
        </main>
      </>
    );
  }

  const last = state.history.length > 0 ? state.history[state.history.length - 1] : null;
  const stars = state.phase === "done" ? designateStars(state.userRoster) : null;
  const cpuStars = state.phase === "done" ? designateStars(state.cpuRoster) : null;

  function starLabel(slotIndex: number, starDes: StarDesignation | null): string | null {
    if (!starDes) return null;
    if (slotIndex === starDes.starIndex) return "⭐ Star";
    if (starDes.coStarIndices.includes(slotIndex)) return "🌟 Co-Star";
    return null;
  }

  function RosterCard({ entry, slotIndex, starDes }: { entry: RosterEntry | null; slotIndex: number; starDes: StarDesignation | null }) {
    const posLabel = GM_POSITION_LABELS[GM_POSITIONS[slotIndex]] ?? `Slot ${slotIndex + 1}`;
    const weight = GM_SLOT_WEIGHTS[slotIndex] ?? 0.1;
    const star = starDes ? starLabel(slotIndex, starDes) : null;

    if (!entry) {
      return (
        <div className="flex items-center gap-2 rounded-lg border border-dashed border-neutral-800 bg-neutral-950/40 px-2 py-1.5">
          <span className="w-14 shrink-0 truncate text-[9px] font-bold uppercase text-neutral-700">{posLabel}</span>
          <span className="text-[10px] text-neutral-700">Open</span>
        </div>
      );
    }

    return (
      <div className="flex items-center gap-2 rounded-lg border border-neutral-800 bg-neutral-900/60 px-2 py-1.5">
        <span className="w-14 shrink-0 truncate text-[9px] font-bold uppercase text-neutral-600">{posLabel}</span>
        <PlayerSilhouette teams={entry.player.teams} number={entry.player.number} name={entry.player.name} className="h-7 w-7 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11px] font-bold text-white">{entry.player.name}</p>
          <div className="flex items-center gap-1.5">
            <span className="text-[9px] text-neutral-600">${entry.paid}</span>
            <span className="text-[9px] text-neutral-600">{weight}x</span>
            {star && <span className="text-[9px] font-bold text-amber-400">{star}</span>}
          </div>
        </div>
        <span className="shrink-0 text-[11px] font-bold" style={{ color: getTier(entry.player.rating).color }}>
          {entry.player.rating}
        </span>
      </div>
    );
  }

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-5 px-4 py-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-amber-400">Full GM Mode</span>
            <span className="ml-2 text-xs text-neutral-500">{cat} · 13-man roster</span>
          </div>
          <div className="flex gap-4 text-sm font-bold">
            <span className="text-amber-400">${state.userBudget}</span>
            <span className="text-neutral-500">CPU ${state.cpuBudget}</span>
          </div>
        </div>

        {/* Draft progress */}
        {state.phase === "bidding" && (
          <div className="flex flex-col items-center gap-4">
            <p className="text-xs text-neutral-500">
              Player {state.history.length + 1} of {state.pool.length} · Your roster {filledCount(state.userRoster)}/{GM_ROSTER_SIZE}
            </p>
            {last && (
              <p className="w-full rounded-xl border border-neutral-800 bg-neutral-900/60 px-3 py-2 text-center text-xs text-neutral-400">
                {last.player.name}: you ${last.userBid}, CPU ${last.cpuBid} →{" "}
                <span className={last.winner === "user" ? "font-bold text-amber-400" : "font-bold text-neutral-300"}>
                  {last.winner === "user" ? "yours" : "CPU's"} for ${last.paid}
                </span>
              </p>
            )}
            {state.current && (
              <>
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
              </>
            )}
          </div>
        )}

        {/* Rosters — tabbed on mobile */}
        <div className="flex gap-1 md:hidden">
          <button
            onClick={() => setRosterTab("mine")}
            className={`flex-1 rounded-lg py-1.5 text-xs font-bold ${rosterTab === "mine" ? "bg-amber-500/15 text-amber-400" : "text-neutral-500"}`}
          >
            Your Roster ({filledCount(state.userRoster)}/{GM_ROSTER_SIZE})
          </button>
          <button
            onClick={() => setRosterTab("opp")}
            className={`flex-1 rounded-lg py-1.5 text-xs font-bold ${rosterTab === "opp" ? "bg-neutral-800 text-neutral-200" : "text-neutral-500"}`}
          >
            CPU ({filledCount(state.cpuRoster)}/{GM_ROSTER_SIZE})
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className={rosterTab !== "mine" ? "hidden md:block" : ""}>
            <h3 className="mb-1.5 hidden text-xs font-bold text-neutral-400 md:block">
              Your Roster ({filledCount(state.userRoster)}/{GM_ROSTER_SIZE})
            </h3>
            <div className="flex flex-col gap-1">
              {state.userRoster.map((entry, i) => (
                <RosterCard key={i} entry={entry} slotIndex={i} starDes={stars} />
              ))}
            </div>
          </div>
          <div className={rosterTab !== "opp" ? "hidden md:block" : ""}>
            <h3 className="mb-1.5 hidden text-xs font-bold text-neutral-400 md:block">
              CPU Roster ({filledCount(state.cpuRoster)}/{GM_ROSTER_SIZE})
            </h3>
            <div className="flex flex-col gap-1">
              {state.cpuRoster.map((entry, i) => (
                <RosterCard key={i} entry={entry} slotIndex={i} starDes={cpuStars} />
              ))}
            </div>
          </div>
        </div>

        {/* Series results */}
        {state.phase === "done" && series && (
          <div className="flex flex-col items-center gap-4">
            <div className="rounded-2xl border border-amber-500/40 bg-amber-500/5 px-6 py-5 text-center">
              <p className="text-xs font-bold uppercase tracking-widest text-amber-400">Best of 7</p>
              <p className="mt-1 text-3xl font-extrabold text-white">
                {series.userWins} – {series.cpuWins}
              </p>
              <p className={`mt-1 text-lg font-bold ${series.winner === "user" ? "text-amber-400" : "text-red-400"}`}>
                {series.winner === "user" ? "You win!" : "CPU wins"}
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
              <span>Your team: {gmTeamStrength(state.userRoster).toFixed(1)}</span>
              <span>CPU team: {gmTeamStrength(state.cpuRoster).toFixed(1)}</span>
            </div>

            {/* Save game */}
            <ModeSaveIndicator
              params={{
                mode: "full-gm",
                category: categoryParam,
                userRoster: serializeModeRoster(state.userRoster, GM_POSITIONS.map((p) => GM_POSITION_LABELS[p])),
                cpuRoster: serializeModeRoster(state.cpuRoster, GM_POSITIONS.map((p) => GM_POSITION_LABELS[p])),
                userAvgRating: gmTeamStrength(state.userRoster),
                cpuAvgRating: gmTeamStrength(state.cpuRoster),
                seriesResult: `${Math.max(series.userWins, series.cpuWins)}-${Math.min(series.userWins, series.cpuWins)}`,
                userWon: series.winner === "user",
              }}
            />

            <div className="flex gap-3">
              <Link
                href={`/full-gm?category=${categoryParam}&t=${Date.now()}`}
                className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-black transition hover:bg-amber-400"
              >
                Draft again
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
              Draft log ({state.history.length} picks)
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
