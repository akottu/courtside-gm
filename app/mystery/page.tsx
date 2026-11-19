"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import BidInput from "@/components/BidInput";
import ModeSaveIndicator from "@/components/ModeSaveIndicator";
import PlayerSilhouette from "@/components/PlayerSilhouette";
import SiteHeader from "@/components/SiteHeader";
import { getCpuBid } from "@/lib/cpu";
import { getPool, poolName } from "@/lib/pools";
import { pickRandomPool } from "@/lib/randomPool";
import { setSeed, random } from "@/lib/rng";
import { serializeModeRoster } from "@/lib/modeSave";
import { simulateSeries, teamStrength, type SeriesResult } from "@/lib/simulation";
import { getTier } from "@/lib/tiers";
import { optimalAssignment, penaltyForSlot } from "@/lib/positionPenalty";
import type { Player, RosterEntry, Roster, Side } from "@/lib/types";
import { ROSTER_SIZE, STARTING_BUDGET } from "@/lib/types";

export default function MysteryPage() {
  return (
    <Suspense fallback={null}>
      <MysteryInner />
    </Suspense>
  );
}

// ── Hint system ──────────────────────────────────────────────────
// Each hint costs budget dollars and reveals one piece of info about the hidden player.
const HINT_COSTS = {
  position: 1,   // Reveals primary position (PG/SG/SF/PF/C)
  era: 1,        // Reveals era (2020s, 1990s, etc.)
  team: 1,       // Reveals primary team
  tier: 2,       // Reveals tier (Bronze/Silver/Gold/Diamond)
  rating: 3,     // Reveals exact rating number
} as const;

type HintType = keyof typeof HINT_COSTS;

interface HintState {
  position: boolean;
  era: boolean;
  team: boolean;
  tier: boolean;
  rating: boolean;
}

const NO_HINTS: HintState = { position: false, era: false, team: false, tier: false, rating: false };

type Phase = "bidding" | "done";

interface MysteryState {
  pool: Player[];
  queue: Player[];
  current: Player | null;
  currentHints: HintState;
  userBudget: number;
  cpuBudget: number;
  userRoster: Roster;
  cpuRoster: Roster;
  phase: Phase;
  history: { player: Player; userBid: number; cpuBid: number; winner: Side; paid: number }[];
  hintsSpent: number; // total budget spent on hints
}

function emptyRoster(): Roster {
  return Array(ROSTER_SIZE).fill(null);
}

function filledCount(roster: Roster): number {
  return roster.filter(Boolean).length;
}

function autoPlace(roster: Roster, entry: RosterEntry): Roster {
  const next = [...roster];
  const open = roster.map((s, i) => (s === null ? i : -1)).filter((i) => i >= 0);
  if (open.length === 0) return next;
  if (open.length === 1) { next[open[0]] = entry; return next; }
  // Pick lowest penalty slot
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
  for (let slot = 0; slot < assignment.length; slot++) {
    next[slot] = entries[assignment[slot]];
  }
  return next;
}

function MysteryInner() {
  const router = useRouter();
  const params = useSearchParams();
  const [categoryParam] = useState(() => params.get("category") ?? pickRandomPool());
  const cat = poolName(categoryParam);

  const [state, setState] = useState<MysteryState | null>(null);
  const [series, setSeries] = useState<SeriesResult | null>(null);
  const initRef = useRef(false);
  const catRef = useRef(categoryParam);
  catRef.current = categoryParam;

  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;
    setSeed(`mystery-${Date.now()}`);
    const allPlayers = getPool(categoryParam);
    const shuffled = [...allPlayers].sort(() => random("mys-shuffle") - 0.5);
    const pool = shuffled.slice(0, 10);
    if (pool.length < 10) { router.replace("/"); return; }
    const queue = [...pool];
    const current = queue.shift()!;
    setState({
      pool, queue, current, currentHints: { ...NO_HINTS },
      userBudget: STARTING_BUDGET, cpuBudget: STARTING_BUDGET,
      userRoster: emptyRoster(), cpuRoster: emptyRoster(),
      phase: "bidding", history: [], hintsSpent: 0,
    });
  }, [categoryParam, router]);

  const buyHint = useCallback((hint: HintType) => {
    setState((prev) => {
      if (!prev || !prev.current || prev.phase !== "bidding") return prev;
      if (prev.currentHints[hint]) return prev; // already bought
      const cost = HINT_COSTS[hint];
      if (prev.userBudget < cost) return prev;
      return {
        ...prev,
        userBudget: prev.userBudget - cost,
        currentHints: { ...prev.currentHints, [hint]: true },
        hintsSpent: prev.hintsSpent + cost,
      };
    });
  }, []);

  const bid = useCallback((amount: number) => {
    setState((prev) => {
      if (!prev || !prev.current || prev.phase !== "bidding") return prev;
      const player = prev.current;
      // CPU always sees the player (unfair advantage — that's the mystery!)
      const cpuDecision = getCpuBid({
        player, budget: prev.cpuBudget,
        slotsRemaining: ROSTER_SIZE - filledCount(prev.cpuRoster),
        opponentSlotsRemaining: ROSTER_SIZE - filledCount(prev.userRoster),
        opponentBudget: prev.userBudget,
        poolAvgRating: prev.pool.reduce((s, p) => s + p.rating, 0) / prev.pool.length,
        cpuRoster: prev.cpuRoster, category: catRef.current, difficulty: "medium",
      });
      const cpuBid = cpuDecision.passed ? 0 : cpuDecision.amount;
      const userBid = amount;

      let winner: Side;
      let paid: number;
      if (userBid > cpuBid) { winner = "user"; paid = userBid; }
      else if (cpuBid > userBid) { winner = "cpu"; paid = cpuBid; }
      else { winner = random(`mys-tie-${prev.history.length}`) < 0.5 ? "user" : "cpu"; paid = userBid; }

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
        return { ...prev, current: null, currentHints: { ...NO_HINTS }, userBudget, cpuBudget,
          userRoster: reoptimize(userRoster), cpuRoster: reoptimize(cpuRoster), phase: "done" as const, history, hintsSpent: prev.hintsSpent };
      }

      // Auto-award remaining
      const queue = [...prev.queue];
      if (userFull || cpuFull) {
        const side = userFull ? "cpu" : "user";
        while (queue.length > 0 && (side === "user" ? filledCount(userRoster) : filledCount(cpuRoster)) < ROSTER_SIZE) {
          const p = queue.shift()!;
          const autoEntry: RosterEntry = { player: p, paid: 0, userBid: 0, cpuBid: 0, auto: true };
          if (side === "user") userRoster = autoPlace(userRoster, autoEntry);
          else cpuRoster = autoPlace(cpuRoster, autoEntry);
          history.push({ player: p, userBid: 0, cpuBid: 0, winner: side, paid: 0 });
        }
        return { ...prev, queue: [], current: null, currentHints: { ...NO_HINTS }, userBudget, cpuBudget,
          userRoster: reoptimize(userRoster), cpuRoster: reoptimize(cpuRoster), phase: "done" as const, history, hintsSpent: prev.hintsSpent };
      }

      const next = queue.shift() ?? null;
      return { ...prev, queue, current: next, currentHints: { ...NO_HINTS }, userBudget, cpuBudget,
        userRoster, cpuRoster, phase: next ? "bidding" as const : "done" as const, history, hintsSpent: prev.hintsSpent };
    });
  }, []);

  const pass = useCallback(() => bid(0), [bid]);

  useEffect(() => {
    if (!state || state.phase !== "done" || series) return;
    setSeries(simulateSeries(state.userRoster, state.cpuRoster, categoryParam));
  }, [state, series, categoryParam]);

  if (!state) {
    return (
      <><SiteHeader />
        <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center px-4 py-10">
          <p className="text-neutral-500">Shuffling the mystery deck&hellip;</p>
        </main>
      </>
    );
  }

  const last = state.history.length > 0 ? state.history[state.history.length - 1] : null;
  const player = state.current;
  const hints = state.currentHints;

  return (
    <><SiteHeader />
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-5 px-4 py-6">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-purple-400">Mystery Draft</span>
            <span className="ml-2 text-xs text-neutral-500">{cat}</span>
          </div>
          <div className="flex gap-4 text-sm font-bold">
            <span className="text-amber-400">${state.userBudget}</span>
            <span className="text-neutral-500">CPU ${state.cpuBudget}</span>
          </div>
        </div>

        {/* Bidding phase */}
        {state.phase === "bidding" && player && (
          <div className="flex flex-col items-center gap-4">
            {last && (
              <p className="w-full rounded-xl border border-neutral-800 bg-neutral-900/60 px-3 py-2 text-center text-xs text-neutral-400">
                That was <span className="font-bold text-white">{last.player.name}</span> ({last.player.rating}) →{" "}
                <span className={last.winner === "user" ? "font-bold text-amber-400" : "font-bold text-neutral-300"}>
                  {last.winner === "user" ? "yours" : "CPU's"} for ${last.paid}
                </span>
              </p>
            )}
            <p className="text-xs text-neutral-500">
              Player {state.history.length + 1} of {state.pool.length} · Hints spent: ${state.hintsSpent}
            </p>

            {/* Mystery player card */}
            <div className="w-full rounded-2xl border-2 border-purple-500/40 bg-gradient-to-b from-purple-500/5 to-neutral-950 p-5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-purple-400">❓ Mystery Player</span>
                {hints.rating ? (
                  <span className="font-mono text-lg font-bold" style={{ color: getTier(player.rating).color }}>
                    {player.rating}
                  </span>
                ) : hints.tier ? (
                  <span className="text-sm font-bold" style={{ color: getTier(player.rating).color }}>
                    {getTier(player.rating).name} Tier
                  </span>
                ) : (
                  <span className="text-sm text-neutral-600">???</span>
                )}
              </div>

              {/* Revealed hints */}
              <div className="mt-3 flex flex-wrap gap-2">
                {hints.position && (
                  <span className="rounded-full bg-purple-500/20 px-3 py-1 text-xs font-bold text-purple-300">
                    {player.positions[0]}
                  </span>
                )}
                {hints.era && (
                  <span className="rounded-full bg-purple-500/20 px-3 py-1 text-xs font-bold text-purple-300">
                    {player.era}
                  </span>
                )}
                {hints.team && (
                  <span className="rounded-full bg-purple-500/20 px-3 py-1 text-xs font-bold text-purple-300">
                    {player.teams[0]}
                  </span>
                )}
                {!hints.position && !hints.era && !hints.team && !hints.tier && !hints.rating && (
                  <span className="text-xs text-neutral-600">No hints revealed yet. Buy some below!</span>
                )}
              </div>

              {/* Silhouette (shown only when team is revealed) */}
              {hints.team && (
                <div className="mt-3 flex justify-center">
                  <PlayerSilhouette
                    teams={[player.teams[0]]}
                    number={hints.rating || hints.tier ? player.number : 0}
                    name="?"
                    className="h-16 w-16 opacity-50"
                  />
                </div>
              )}
            </div>

            {/* Hint buttons */}
            <div className="w-full">
              <p className="mb-2 text-xs font-bold uppercase tracking-widest text-neutral-500">Buy Hints</p>
              <div className="grid grid-cols-5 gap-1.5">
                {(Object.entries(HINT_COSTS) as [HintType, number][]).map(([hint, cost]) => (
                  <button
                    key={hint}
                    onClick={() => buyHint(hint)}
                    disabled={hints[hint] || state.userBudget < cost}
                    className={`flex flex-col items-center rounded-lg border px-2 py-2 text-center transition ${
                      hints[hint]
                        ? "border-purple-500/40 bg-purple-500/10 text-purple-400"
                        : state.userBudget < cost
                          ? "border-neutral-900 opacity-30 text-neutral-600"
                          : "border-neutral-700 text-neutral-400 hover:border-purple-500 hover:text-purple-300"
                    }`}
                  >
                    <span className="text-[10px] font-bold capitalize">{hint}</span>
                    <span className="text-[9px] text-neutral-600">{hints[hint] ? "✓" : `$${cost}`}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Bid input */}
            <BidInput
              key={player.id}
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
        <div className="grid grid-cols-2 gap-3">
          <div>
            <h3 className="mb-1.5 text-xs font-bold text-neutral-400">Your Roster</h3>
            {state.userRoster.map((entry, i) => (
              <RosterMiniSlot key={i} entry={entry} index={i} />
            ))}
          </div>
          <div>
            <h3 className="mb-1.5 text-xs font-bold text-neutral-400">CPU Roster</h3>
            {state.cpuRoster.map((entry, i) => (
              <RosterMiniSlot key={i} entry={entry} index={i} />
            ))}
          </div>
        </div>

        {/* Results */}
        {state.phase === "done" && series && (
          <div className="flex flex-col items-center gap-4">
            <div className="rounded-2xl border border-purple-500/40 bg-purple-500/5 px-6 py-5 text-center">
              <p className="text-xs font-bold uppercase tracking-widest text-purple-400">Best of 7</p>
              <p className="mt-1 text-3xl font-extrabold text-white">
                {series.userWins} – {series.cpuWins}
              </p>
              <p className={`mt-1 text-lg font-bold ${series.winner === "user" ? "text-amber-400" : "text-red-400"}`}>
                {series.winner === "user" ? "You win!" : "CPU wins"}
              </p>
              <p className="mt-1 text-xs text-neutral-500">
                You spent ${state.hintsSpent} on hints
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

            {/* Save game */}
            <ModeSaveIndicator
              params={{
                mode: "mystery",
                category: categoryParam,
                userRoster: serializeModeRoster(state.userRoster, ["PG", "SG", "SF", "PF", "C"]),
                cpuRoster: serializeModeRoster(state.cpuRoster, ["PG", "SG", "SF", "PF", "C"]),
                userAvgRating: teamStrength(state.userRoster),
                cpuAvgRating: teamStrength(state.cpuRoster),
                seriesResult: `${Math.max(series.userWins, series.cpuWins)}-${Math.min(series.userWins, series.cpuWins)}`,
                userWon: series.winner === "user",
              }}
            />

            <div className="flex gap-3">
              <Link
                href={`/mystery?category=${categoryParam}&t=${Date.now()}`}
                className="rounded-xl bg-purple-500 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-purple-400"
              >
                Play again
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
            <ol className="mt-2 flex flex-col gap-0.5 text-[11px] text-neutral-400">
              {state.history.map((h, i) => (
                <li key={i}>
                  <span className="font-mono text-neutral-600">{i + 1}.</span>{" "}
                  <span className="font-bold text-white">{h.player.name}</span> ({h.player.rating}) → {h.winner === "user" ? "You" : "CPU"} for ${h.paid}
                </li>
              ))}
            </ol>
          </details>
        )}
      </main>
    </>
  );
}

/** Compact roster slot for mystery mode (same as blacktop's). */
function RosterMiniSlot({ entry, index }: { entry: RosterEntry | null; index: number }) {
  const positions = ["PG", "SG", "SF", "PF", "C"];
  if (!entry) {
    return (
      <div className="mb-1.5 rounded-xl border border-dashed border-neutral-800 bg-neutral-950/40 px-3 py-2">
        <span className="text-[10px] font-bold uppercase text-neutral-700">{positions[index]}</span>
        <p className="text-xs text-neutral-600">Open</p>
      </div>
    );
  }
  return (
    <div className="mb-1.5 rounded-xl border border-neutral-800 bg-neutral-900/60 px-3 py-2">
      <span className="text-[10px] font-bold uppercase text-neutral-600">{positions[index]}</span>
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
    </div>
  );
}
