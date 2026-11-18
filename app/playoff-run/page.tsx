"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import BidInput from "@/components/BidInput";
import ModeSaveIndicator from "@/components/ModeSaveIndicator";
import PlayerCard from "@/components/PlayerCard";
import RosterSlot from "@/components/RosterSlot";
import SiteHeader from "@/components/SiteHeader";
import { getCpuBid, type CpuDifficulty } from "@/lib/cpu";
import { serializeModeRoster } from "@/lib/modeSave";
import { optimalAssignment, penaltyForSlot } from "@/lib/positionPenalty";
import { drawPool, poolName } from "@/lib/pools";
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

// ── Constants ──────────────────────────────────────────────────────

const ROUND_NAMES = ["First Round", "Conference Semis", "Conference Finals", "NBA Finals"] as const;
const ROUND_DIFFICULTIES: CpuDifficulty[] = ["easy", "medium", "medium", "hard"];
const POOL_ROTATION = ["modern-day", "hall-of-fame", "champions", "all-stars", "fan-favorites", "goat-debate", "nba-75"];

interface RoundResult {
  round: number;
  roundName: string;
  poolId: string;
  series: SeriesResult;
  userRoster: Roster;
  cpuRoster: Roster;
  won: boolean;
}

type RunPhase = "drafting" | "results" | "eliminated" | "champion";

interface DraftState {
  pool: Player[];
  queue: Player[];
  current: Player | null;
  userBudget: number;
  cpuBudget: number;
  userRoster: Roster;
  cpuRoster: Roster;
  history: { player: Player; userBid: number; cpuBid: number; winner: Side; paid: number }[];
  done: boolean;
}

// ── Helpers ────────────────────────────────────────────────────────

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
  if (open.length === 1) {
    next[open[0]] = entry;
    return next;
  }
  let bestSlot = open[0];
  let bestPenalty = Infinity;
  for (const slot of open) {
    const p = penaltyForSlot(entry.player.positions, slot);
    if (p < bestPenalty) {
      bestPenalty = p;
      bestSlot = slot;
    }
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

function initDraft(poolId: string): DraftState {
  const pool = drawPool(poolId);
  const queue = [...pool];
  const current = queue.shift()!;
  return {
    pool,
    queue,
    current,
    userBudget: STARTING_BUDGET,
    cpuBudget: STARTING_BUDGET,
    userRoster: emptyRoster(),
    cpuRoster: emptyRoster(),
    history: [],
    done: false,
  };
}

// ── Component ──────────────────────────────────────────────────────

function PlayoffRunInner() {
  const [currentRound, setCurrentRound] = useState(0); // 0-3
  const [roundResults, setRoundResults] = useState<RoundResult[]>([]);
  const [phase, setPhase] = useState<RunPhase>("drafting");
  const [draft, setDraft] = useState<DraftState | null>(null);
  const [series, setSeries] = useState<SeriesResult | null>(null);
  const [rosterTab, setRosterTab] = useState<"mine" | "opp">("mine");
  const initRef = useRef(false);
  const seedBase = useRef(`playoff-${Date.now()}`);

  // Pick a pool for a given round
  const poolForRound = useCallback((round: number) => {
    const idx = (round + Math.floor(Date.now() / 86400000)) % POOL_ROTATION.length;
    return POOL_ROTATION[idx];
  }, []);

  // Initialize first round
  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;
    setSeed(seedBase.current);
    const poolId = poolForRound(0);
    setDraft(initDraft(poolId));
  }, [poolForRound]);

  // Bid handler
  const bid = useCallback((amount: number) => {
    setDraft((prev) => {
      if (!prev || !prev.current || prev.done) return prev;
      const player = prev.current;
      const difficulty = ROUND_DIFFICULTIES[currentRound] ?? "hard";
      const cpuDecision = getCpuBid({
        player,
        budget: prev.cpuBudget,
        slotsRemaining: ROSTER_SIZE - filledCount(prev.cpuRoster),
        opponentSlotsRemaining: ROSTER_SIZE - filledCount(prev.userRoster),
        opponentBudget: prev.userBudget,
        poolAvgRating: prev.pool.reduce((s, p) => s + p.rating, 0) / prev.pool.length,
        cpuRoster: prev.cpuRoster,
        difficulty,
      });
      const cpuBid = cpuDecision.passed ? 0 : cpuDecision.amount;
      const userBid = amount;

      let winner: Side;
      let paid: number;
      if (userBid > cpuBid) { winner = "user"; paid = userBid; }
      else if (cpuBid > userBid) { winner = "cpu"; paid = cpuBid; }
      else { winner = random(`pr-tie-${currentRound}-${prev.history.length}`) < 0.5 ? "user" : "cpu"; paid = userBid; }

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
        return { ...prev, current: null, userBudget, cpuBudget, userRoster: reoptimize(userRoster), cpuRoster: reoptimize(cpuRoster), done: true, history };
      }

      // Auto-award remaining if one side is full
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
        return { ...prev, queue: [], current: null, userBudget, cpuBudget, userRoster: reoptimize(userRoster), cpuRoster: reoptimize(cpuRoster), done: true, history };
      }

      const next = queue.shift() ?? null;
      return { ...prev, queue, current: next, userBudget, cpuBudget, userRoster, cpuRoster, phase: next ? "bidding" as const : "done" as const, history, done: !next };
    });
  }, [currentRound]);

  const pass = useCallback(() => bid(0), [bid]);

  // Simulate series once draft is done
  useEffect(() => {
    if (!draft || !draft.done || series) return;
    const prefix = `pr-r${currentRound}`;
    const result = simulateSeries(draft.userRoster, draft.cpuRoster, undefined, prefix);
    setSeries(result);

    const poolId = poolForRound(currentRound);
    const roundResult: RoundResult = {
      round: currentRound,
      roundName: ROUND_NAMES[currentRound],
      poolId,
      series: result,
      userRoster: draft.userRoster,
      cpuRoster: draft.cpuRoster,
      won: result.winner === "user",
    };
    setRoundResults((prev) => [...prev, roundResult]);

    if (result.winner === "user") {
      if (currentRound >= 3) {
        setPhase("champion");
      } else {
        setPhase("results");
      }
    } else {
      setPhase("eliminated");
    }
  }, [draft, series, currentRound, poolForRound]);

  // Advance to next round
  function nextRound() {
    const next = currentRound + 1;
    setCurrentRound(next);
    setSeries(null);
    setPhase("drafting");
    setRosterTab("mine");
    setSeed(`${seedBase.current}-r${next}`);
    const poolId = poolForRound(next);
    setDraft(initDraft(poolId));
  }

  // Restart entire run
  function restart() {
    seedBase.current = `playoff-${Date.now()}`;
    setSeed(seedBase.current);
    setCurrentRound(0);
    setRoundResults([]);
    setSeries(null);
    setPhase("drafting");
    setRosterTab("mine");
    const poolId = poolForRound(0);
    setDraft(initDraft(poolId));
  }

  if (!draft) {
    return (
      <>
        <SiteHeader />
        <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center gap-4 px-4 py-10">
          <p className="text-neutral-500">Setting up the playoffs&hellip;</p>
        </main>
      </>
    );
  }

  const last = draft.history.length > 0 ? draft.history[draft.history.length - 1] : null;
  const poolId = poolForRound(currentRound);
  const cat = poolName(poolId);
  const difficulty = ROUND_DIFFICULTIES[currentRound];

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-5 px-4 py-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-amber-400">Playoff Run</span>
            <span className="ml-2 text-xs text-neutral-500">{ROUND_NAMES[currentRound]}</span>
          </div>
          <div className="flex gap-4 text-sm font-bold">
            <span className="text-amber-400">${draft.userBudget}</span>
            <span className="text-neutral-500">CPU ${draft.cpuBudget}</span>
          </div>
        </div>

        {/* Bracket progress */}
        <div className="flex gap-1">
          {ROUND_NAMES.map((name, i) => {
            const result = roundResults.find((r) => r.round === i);
            const isCurrent = i === currentRound && phase === "drafting";
            return (
              <div
                key={name}
                className={`flex-1 rounded-lg border px-2 py-1.5 text-center text-[10px] font-bold ${
                  result?.won
                    ? "border-amber-500/50 bg-amber-500/10 text-amber-400"
                    : result && !result.won
                      ? "border-red-500/50 bg-red-500/10 text-red-400"
                      : isCurrent
                        ? "border-amber-500/30 bg-amber-500/5 text-white"
                        : "border-neutral-800 text-neutral-600"
                }`}
              >
                {name.replace("Conference ", "")}
                {result?.won && " ✓"}
                {result && !result.won && " ✗"}
              </div>
            );
          })}
        </div>

        {/* Draft info */}
        {phase === "drafting" && (
          <p className="text-center text-xs text-neutral-500">
            {cat} · {difficulty === "easy" ? "Easy" : difficulty === "medium" ? "Medium" : "Hard"} CPU · Round {currentRound + 1} of 4
          </p>
        )}

        {/* Bidding */}
        {phase === "drafting" && !draft.done && draft.current && (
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
              Player {draft.history.length + 1} of {draft.pool.length}
            </p>
            <PlayerCard player={draft.current} showRating size="md" />
            <BidInput
              key={draft.current.id}
              budget={draft.userBudget}
              opponentBudget={draft.cpuBudget}
              disabled={false}
              timed={false}
              onSubmit={(amount) => bid(amount)}
              onPass={() => pass()}
            />
          </div>
        )}

        {/* Rosters — tabbed on mobile */}
        {(phase === "drafting" || phase === "results" || phase === "eliminated" || phase === "champion") && (
          <>
            <div className="flex gap-1 md:hidden">
              <button
                onClick={() => setRosterTab("mine")}
                className={`flex-1 rounded-lg py-1.5 text-xs font-bold ${rosterTab === "mine" ? "bg-amber-500/15 text-amber-400" : "text-neutral-500"}`}
              >
                Your Roster
              </button>
              <button
                onClick={() => setRosterTab("opp")}
                className={`flex-1 rounded-lg py-1.5 text-xs font-bold ${rosterTab === "opp" ? "bg-neutral-800 text-neutral-200" : "text-neutral-500"}`}
              >
                CPU Roster
              </button>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className={rosterTab !== "mine" ? "hidden md:block" : ""}>
                <h3 className="mb-1.5 hidden text-xs font-bold text-neutral-400 md:block">Your Roster</h3>
                <div className="flex flex-col gap-2">
                  {draft.userRoster.map((entry, i) => (
                    <RosterSlot key={i} entry={entry} index={i} />
                  ))}
                </div>
              </div>
              <div className={rosterTab !== "opp" ? "hidden md:block" : ""}>
                <h3 className="mb-1.5 hidden text-xs font-bold text-neutral-400 md:block">CPU Roster</h3>
                <div className="flex flex-col gap-2">
                  {draft.cpuRoster.map((entry, i) => (
                    <RosterSlot key={i} entry={entry} index={i} />
                  ))}
                </div>
              </div>
            </div>
          </>
        )}

        {/* Series results */}
        {(phase === "results" || phase === "eliminated" || phase === "champion") && series && (
          <div className="flex flex-col items-center gap-4">
            {phase === "champion" && (
              <div className="animate-pop text-center">
                <p className="text-4xl">🏆</p>
                <p className="mt-2 text-2xl font-extrabold text-amber-400">Champion!</p>
                <p className="text-sm text-neutral-400">You swept the playoffs</p>
              </div>
            )}

            <div className={`rounded-2xl border px-6 py-4 text-center ${
              series.winner === "user" ? "border-amber-500/40 bg-amber-500/5" : "border-red-500/40 bg-red-500/5"
            }`}>
              <p className="text-xs font-bold uppercase tracking-widest text-neutral-400">
                {ROUND_NAMES[currentRound]}
              </p>
              <p className="mt-1 text-3xl font-extrabold text-white">
                {series.userWins} – {series.cpuWins}
              </p>
              <p className={`mt-1 text-lg font-bold ${series.winner === "user" ? "text-amber-400" : "text-red-400"}`}>
                {series.winner === "user" ? "You advance!" : "Eliminated"}
              </p>
            </div>

            {/* Game scores */}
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
              <span>Your team: {teamStrength(draft.userRoster).toFixed(1)}</span>
              <span>CPU team: {teamStrength(draft.cpuRoster).toFixed(1)}</span>
            </div>

            {phase === "eliminated" && (
              <p className="text-sm text-neutral-400">
                Eliminated in the {ROUND_NAMES[currentRound]} · {roundResults.filter((r) => r.won).length} round{roundResults.filter((r) => r.won).length !== 1 ? "s" : ""} won
              </p>
            )}

            {/* Save game on elimination or championship */}
            {(phase === "eliminated" || phase === "champion") && (
              <ModeSaveIndicator
                params={{
                  mode: "playoff-run",
                  category: POOL_ROTATION[currentRound % POOL_ROTATION.length],
                  userRoster: serializeModeRoster(draft.userRoster, ["PG", "SG", "SF", "PF", "C"]),
                  cpuRoster: serializeModeRoster(draft.cpuRoster, ["PG", "SG", "SF", "PF", "C"]),
                  userAvgRating: teamStrength(draft.userRoster),
                  cpuAvgRating: teamStrength(draft.cpuRoster),
                  seriesResult: `${Math.max(series.userWins, series.cpuWins)}-${Math.min(series.userWins, series.cpuWins)}`,
                  userWon: phase === "champion",
                }}
                difficulty={ROUND_DIFFICULTIES[currentRound]}
              />
            )}

            {/* Action buttons */}
            <div className="flex gap-3">
              {phase === "results" && (
                <button
                  onClick={nextRound}
                  className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-black transition hover:bg-amber-400"
                >
                  {ROUND_NAMES[currentRound + 1]} →
                </button>
              )}
              {(phase === "eliminated" || phase === "champion") && (
                <button
                  onClick={restart}
                  className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-black transition hover:bg-amber-400"
                >
                  New Run
                </button>
              )}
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
        {draft.history.length > 0 && (
          <details className="rounded-xl border border-neutral-800 bg-neutral-900/40 px-4 py-3">
            <summary className="cursor-pointer text-xs font-bold uppercase tracking-widest text-neutral-500">
              Draft log
            </summary>
            <ol className="mt-2 flex flex-col gap-0.5 text-[11px] text-neutral-400">
              {draft.history.map((h, i) => (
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
