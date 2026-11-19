"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import BidInput from "@/components/BidInput";
import PlayerCard from "@/components/PlayerCard";
import SimpleDraftHistory from "@/components/SimpleDraftHistory";
import RosterSlot from "@/components/RosterSlot";
import SiteHeader from "@/components/SiteHeader";
import { getCpuBid, DIFFICULTY_LABELS, DIFFICULTY_COLORS, type CpuDifficulty } from "@/lib/cpu";
import { resolveBid } from "@/lib/modeBid";
import { serializeModeRoster, saveModeGame } from "@/lib/modeSave";
import { useAuth } from "@/lib/AuthContext";
import { supabase } from "@/lib/supabase";
import { optimalAssignment, penaltyForSlot } from "@/lib/positionPenalty";
import { drawPool, poolName, allPoolIds } from "@/lib/pools";
import { setSeed, random } from "@/lib/rng";
import { simulateSeries, teamStrength, type SeriesResult } from "@/lib/simulation";
import type { Player, RosterEntry, Roster, Side } from "@/lib/types";
import { ROSTER_SIZE, STARTING_BUDGET } from "@/lib/types";

export default function GauntletPage() {
  return (
    <Suspense fallback={null}>
      <GauntletInner />
    </Suspense>
  );
}

// ── 7 Gauntlet tiers ────────────────────────────────────────────────
const GAUNTLET_TIERS: { name: string; difficulty: CpuDifficulty; color: string; emoji: string; rounds: number }[] = [
  { name: "Rookie", difficulty: "rookie", color: "text-green-400", emoji: "🌱", rounds: 5 },
  { name: "Pro", difficulty: "pro", color: "text-green-300", emoji: "⚡", rounds: 5 },
  { name: "Starter", difficulty: "starter", color: "text-amber-400", emoji: "🏀", rounds: 5 },
  { name: "All-Star", difficulty: "all-star", color: "text-amber-300", emoji: "⭐", rounds: 5 },
  { name: "Superstar", difficulty: "superstar", color: "text-red-400", emoji: "💫", rounds: 5 },
  { name: "Hall of Fame", difficulty: "hall-of-fame", color: "text-red-500", emoji: "🏆", rounds: 5 },
  { name: "Legend", difficulty: "legend", color: "text-purple-400", emoji: "👑", rounds: Infinity },
];

function tierForRound(round: number): typeof GAUNTLET_TIERS[number] {
  let acc = 0;
  for (const tier of GAUNTLET_TIERS) {
    acc += tier.rounds === Infinity ? 999 : tier.rounds;
    if (round <= acc) return tier;
  }
  return GAUNTLET_TIERS[GAUNTLET_TIERS.length - 1]; // Legend forever
}

function tierIndexForRound(round: number): number {
  let acc = 0;
  for (let i = 0; i < GAUNTLET_TIERS.length; i++) {
    acc += GAUNTLET_TIERS[i].rounds === Infinity ? 999 : GAUNTLET_TIERS[i].rounds;
    if (round <= acc) return i;
  }
  return GAUNTLET_TIERS.length - 1;
}

function roundInTier(round: number): number {
  let acc = 0;
  for (const tier of GAUNTLET_TIERS) {
    const tierRounds = tier.rounds === Infinity ? 999 : tier.rounds;
    if (round <= acc + tierRounds) return round - acc;
    acc += tierRounds;
  }
  return round;
}

// Random pool from all available pools (10+ players to ensure a full draft)
const VIABLE_POOLS = allPoolIds().filter((id) => {
  try { return drawPool(id).length >= 10; } catch { return false; }
});

function randomPoolId(round: number): string {
  if (VIABLE_POOLS.length === 0) return "modern-day";
  const idx = Math.floor(random(`gnt-pool-${round}`) * VIABLE_POOLS.length);
  return VIABLE_POOLS[idx];
}

// ── State types ──────────────────────────────────────────────────
type GauntletPhase = "drafting" | "simulated" | "eliminated";

interface BidOutcome {
  player: Player;
  userBid: number;
  cpuBid: number;
  winner: Side;
  paid: number;
  userPassed?: boolean;
  cpuPassed?: boolean;
  requeued?: boolean;
  tie?: boolean;
}

interface DraftState {
  pool: Player[];
  queue: Player[];
  current: Player | null;
  userBudget: number;
  cpuBudget: number;
  userRoster: Roster;
  cpuRoster: Roster;
  draftHistory: BidOutcome[];
  /** All bid outcomes including passes/re-queues, for the banner. */
  lastOutcome: BidOutcome | null;
  tieCounts: Record<number, number>;
}

interface RoundResult {
  round: number;
  poolId: string;
  difficulty: CpuDifficulty;
  tierName: string;
  series: SeriesResult;
  userStrength: number;
  cpuStrength: number;
}

interface GauntletState {
  round: number;
  phase: GauntletPhase;
  difficulty: CpuDifficulty;
  tierName: string;
  tierColor: string;
  poolId: string;
  draft: DraftState | null;
  series: SeriesResult | null;
  results: RoundResult[];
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

function initRound(round: number, prevResults: RoundResult[] = []): GauntletState {
  const tier = tierForRound(round);
  setSeed(`gauntlet-${Date.now()}-r${round}`);
  const poolId = randomPoolId(round);
  const pool = drawPool(poolId);
  const queue = [...pool];
  const current = queue.shift()!;
  return {
    round,
    phase: "drafting",
    difficulty: tier.difficulty,
    tierName: tier.name,
    tierColor: tier.color,
    poolId,
    draft: {
      pool, queue, current,
      userBudget: STARTING_BUDGET,
      cpuBudget: STARTING_BUDGET,
      userRoster: emptyRoster(),
      cpuRoster: emptyRoster(),
      draftHistory: [],
      lastOutcome: null,
      tieCounts: {},
    },
    series: null,
    results: prevResults,
  };
}

// ── Persistence ──────────────────────────────────────────────────
const SAVE_KEY = "cgm-gauntlet-run";

interface SavedRun {
  round: number;
  results: RoundResult[];
}

function saveRun(round: number, results: RoundResult[]) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ round, results })); } catch {}
}

function loadRun(): SavedRun | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as SavedRun;
    if (data.round > 1 && Array.isArray(data.results)) return data;
  } catch {}
  return null;
}

function clearRun() {
  try { localStorage.removeItem(SAVE_KEY); } catch {}
}

// ── Component ────────────────────────────────────────────────────
function GauntletInner() {
  const { user } = useAuth();
  const [savedRun] = useState<SavedRun | null>(() => loadRun());
  const [showResume, setShowResume] = useState(() => loadRun() !== null);
  const [state, setState] = useState<GauntletState>(() => initRound(1));
  const prevResultsRef = useRef<RoundResult[]>([]);
  const savedRoundsRef = useRef<Set<number>>(new Set());

  // Auto-save each round as a completed draft
  useEffect(() => {
    if (!supabase || !user || !state.draft || !state.series) return;
    if (state.phase !== "simulated" && state.phase !== "eliminated") return;
    if (savedRoundsRef.current.has(state.round)) return;
    savedRoundsRef.current.add(state.round);

    void saveModeGame(supabase, {
      userId: user.id,
      mode: "gauntlet",
      category: state.poolId,
      userRoster: serializeModeRoster(state.draft.userRoster, ["PG", "SG", "SF", "PF", "C"]),
      cpuRoster: serializeModeRoster(state.draft.cpuRoster, ["PG", "SG", "SF", "PF", "C"]),
      userAvgRating: teamStrength(state.draft.userRoster),
      cpuAvgRating: teamStrength(state.draft.cpuRoster),
      seriesResult: `${Math.max(state.series.userWins, state.series.cpuWins)}-${Math.min(state.series.userWins, state.series.cpuWins)}`,
      userWon: state.series.winner === "user",
    });
  }, [state.phase, state.round, state.series, state.draft, state.poolId, user]);

  function resumeRun() {
    if (!savedRun) return;
    prevResultsRef.current = savedRun.results;
    setState(initRound(savedRun.round, savedRun.results));
    setShowResume(false);
  }

  function startFresh() {
    clearRun();
    prevResultsRef.current = [];
    setState(initRound(1));
    setShowResume(false);
  }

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
        difficulty: prev.difficulty,
      });
      const cpuAmount = cpuDecision.passed ? 0 : cpuDecision.amount;
      const timesSeen = d.tieCounts[player.id] ?? 0;
      const result = resolveBid(amount, cpuAmount, cpuDecision.passed, random(`gnt-tie-${d.draftHistory.length}`), timesSeen);

      // Tie or both passed — re-queue the player (coin flip on second encounter)
      if (result.winner === null) {
        const queue = [...d.queue, player];
        const next = queue.shift() ?? null;
        const tieCounts = { ...d.tieCounts, [player.id]: timesSeen + 1 };
        const outcome: BidOutcome = { player, userBid: result.userBid, cpuBid: result.cpuBid, winner: "user", paid: 0, userPassed: result.userPassed, cpuPassed: result.cpuPassed, requeued: true, tie: result.tie };
        const draftHistory = [...d.draftHistory, outcome];
        return { ...prev, draft: { ...d, queue, current: next, tieCounts, draftHistory, lastOutcome: outcome } };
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

      const outcome: BidOutcome = { player, userBid, cpuBid, winner, paid, userPassed: result.userPassed, cpuPassed: result.cpuPassed, tie: result.tie };
      const draftHistory = [...d.draftHistory, outcome];
      const userFull = filledCount(userRoster) >= ROSTER_SIZE;
      const cpuFull = filledCount(cpuRoster) >= ROSTER_SIZE;

      function finishDraft(uRoster: Roster, cRoster: Roster, hist: typeof draftHistory, uBud: number, cBud: number, q: Player[]) {
        const finalUser = reoptimize(uRoster);
        const finalCpu = reoptimize(cRoster);
        const series = simulateSeries(finalUser, finalCpu, prev.poolId, `gnt-r${prev.round}`);
        const roundResult: RoundResult = {
          round: prev.round, poolId: prev.poolId, difficulty: prev.difficulty,
          tierName: prev.tierName, series,
          userStrength: teamStrength(finalUser), cpuStrength: teamStrength(finalCpu),
        };
        const results = [...prevResultsRef.current, roundResult];
        prevResultsRef.current = results;
        return {
          ...prev,
          phase: (series.winner === "user" ? "simulated" : "eliminated") as GauntletPhase,
          draft: { ...d, queue: q, current: null, userBudget: uBud, cpuBudget: cBud, userRoster: finalUser, cpuRoster: finalCpu, draftHistory: hist, lastOutcome: hist[hist.length - 1] ?? null },
          series, results,
        };
      }

      if (userFull && cpuFull) {
        return finishDraft(userRoster, cpuRoster, draftHistory, userBudget, cpuBudget, []);
      }

      // Auto-award remaining if one side full
      const queue = [...d.queue];
      if (userFull || cpuFull) {
        const side: Side = userFull ? "cpu" : "user";
        while (queue.length > 0 && (side === "user" ? filledCount(userRoster) : filledCount(cpuRoster)) < ROSTER_SIZE) {
          const p = queue.shift()!;
          const autoEntry: RosterEntry = { player: p, paid: 0, userBid: 0, cpuBid: 0, auto: true };
          if (side === "user") userRoster = autoPlace(userRoster, autoEntry);
          else cpuRoster = autoPlace(cpuRoster, autoEntry);
          draftHistory.push({ player: p, userBid: 0, cpuBid: 0, winner: side, paid: 0 });
        }
        return finishDraft(userRoster, cpuRoster, draftHistory, userBudget, cpuBudget, []);
      }

      const next = queue.shift() ?? null;
      return { ...prev, draft: { ...d, queue, current: next, userBudget, cpuBudget, userRoster, cpuRoster, draftHistory } };
    });
  }, []);

  const pass = useCallback(() => bid(-1), [bid]);

  function nextRound() {
    const nextNum = state.round + 1;
    saveRun(nextNum, prevResultsRef.current);
    setState(initRound(nextNum, prevResultsRef.current));
  }

  function restart() {
    clearRun();
    prevResultsRef.current = [];
    setState(initRound(1));
  }

  const d = state.draft;
  const lastOutcome = d?.lastOutcome ?? null;
  const tier = tierForRound(state.round);
  const tierIdx = tierIndexForRound(state.round);
  const roundNum = roundInTier(state.round);
  const tierRounds = tier.rounds === Infinity ? "∞" : tier.rounds;
  const nextTier = state.round < 35 ? tierForRound(state.round + 1) : null;
  const tierChanged = nextTier && nextTier.name !== tier.name;

  // Resume prompt
  if (showResume && savedRun) {
    const savedTier = tierForRound(savedRun.round);
    const savedRoundInTier = roundInTier(savedRun.round);
    return (
      <>
        <SiteHeader />
        <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center gap-6 px-4 py-10">
          <div className="text-center">
            <span className="text-4xl">🔥</span>
            <h1 className="mt-2 text-2xl font-extrabold text-white">Gauntlet Run in Progress</h1>
            <p className="mt-2 text-sm text-neutral-400">
              <span className={savedTier.color}>{savedTier.emoji} {savedTier.name} Tier</span>
              {" · "}Round {savedRoundInTier}
              {" · "}{savedRun.round - 1} win{savedRun.round - 1 !== 1 ? "s" : ""}
            </p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={resumeRun}
              className="rounded-xl bg-amber-500 px-6 py-3 text-sm font-bold text-black transition hover:bg-amber-400"
            >
              Resume Run
            </button>
            <button
              onClick={startFresh}
              className="rounded-xl border border-neutral-700 bg-neutral-800 px-6 py-3 text-sm font-bold text-neutral-300 transition hover:bg-neutral-700"
            >
              New Run
            </button>
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-5 px-4 py-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-amber-400">🔥 Gauntlet</span>
            <span className="ml-2 text-xs text-neutral-500">Round {state.round}</span>
          </div>
          {d && (
            <div className="flex gap-4 text-sm font-bold">
              <span className="text-amber-400">${d.userBudget}</span>
              <span className="text-neutral-500">CPU ${d.cpuBudget}</span>
            </div>
          )}
        </div>

        {/* Tier progress bar */}
        <div className="rounded-xl border border-neutral-800 bg-neutral-900/40 px-4 py-3">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-lg">{tier.emoji}</span>
              <span className={`text-sm font-bold ${tier.color}`}>{tier.name} Tier</span>
              <span className="text-xs text-neutral-500">Round {roundNum}/{tierRounds}</span>
            </div>
            <span className={`text-xs font-bold ${DIFFICULTY_COLORS[state.difficulty] ?? "text-neutral-400"}`}>
              {DIFFICULTY_LABELS[state.difficulty] ?? state.difficulty} CPU
            </span>
          </div>
          {/* Tier dots */}
          <div className="flex gap-1">
            {GAUNTLET_TIERS.map((t, i) => {
              const isCurrent = i === tierIdx;
              const isPast = i < tierIdx;
              return (
                <div
                  key={t.name}
                  className={`h-1.5 flex-1 rounded-full transition ${
                    isCurrent ? "bg-amber-500" : isPast ? "bg-green-500/60" : "bg-neutral-800"
                  }`}
                  title={t.name}
                />
              );
            })}
          </div>
          <p className="mt-1.5 text-center text-xs text-neutral-500">
            {poolName(state.poolId)} Pool
            {state.round > 1 && <> · 🔥 {state.round - 1} win{state.round - 1 !== 1 ? "s" : ""}</>}
          </p>
        </div>

        {/* Draft phase */}
        {state.phase === "drafting" && d && d.current && (
          <div className="flex flex-col items-center gap-4">
            {lastOutcome && (
              <p className="w-full rounded-xl border border-neutral-800 bg-neutral-900/60 px-3 py-2 text-center text-xs text-neutral-400">
                {lastOutcome.requeued ? (
                  lastOutcome.userPassed && lastOutcome.cpuPassed ? (
                    <><span className="font-semibold text-white">{lastOutcome.player.name}</span>: both passed → <span className="font-bold text-amber-400">back in the queue</span></>
                  ) : lastOutcome.tie ? (
                    <><span className="font-semibold text-white">{lastOutcome.player.name}</span>: tied at ${lastOutcome.userBid} → <span className="font-bold text-amber-400">back in the queue</span></>
                  ) : (
                    <><span className="font-semibold text-white">{lastOutcome.player.name}</span> → <span className="font-bold text-amber-400">re-queued</span></>
                  )
                ) : (
                  <>
                    {lastOutcome.player.name}:{" "}
                    {lastOutcome.userPassed ? "you passed" : `you $${lastOutcome.userBid}`},{" "}
                    {lastOutcome.cpuPassed ? "CPU passed" : `CPU $${lastOutcome.cpuBid}`} →{" "}
                    <span className={lastOutcome.winner === "user" ? "font-bold text-amber-400" : "font-bold text-neutral-300"}>
                      {lastOutcome.winner === "user" ? "yours" : "CPU's"}{lastOutcome.tie ? " (coin flip)" : ""} for ${lastOutcome.paid}
                    </span>
                  </>
                )}
              </p>
            )}
            <p className="text-xs text-neutral-500">
              Player {d.draftHistory.length + 1} of {d.pool.length}
            </p>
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
        )}

        {/* Rosters */}
        {d && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <h3 className="mb-1.5 text-xs font-bold text-neutral-400">Your Roster</h3>
              <div className="flex flex-col gap-1.5">
                {d.userRoster.map((entry, i) => (
                  <RosterSlot key={i} entry={entry} index={i} />
                ))}
              </div>
            </div>
            <div>
              <h3 className="mb-1.5 text-xs font-bold text-neutral-400">CPU Roster</h3>
              <div className="flex flex-col gap-1.5">
                {d.cpuRoster.map((entry, i) => (
                  <RosterSlot key={i} entry={entry} index={i} />
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Won round */}
        {state.phase === "simulated" && state.series && (
          <div className="flex flex-col items-center gap-4">
            <div className="rounded-2xl border border-green-500/40 bg-green-500/5 px-6 py-5 text-center">
              <p className="text-xs font-bold uppercase tracking-widest text-green-400">
                {tier.emoji} {tier.name} Tier — Round {roundNum} Victory!
              </p>
              <p className="mt-1 text-3xl font-extrabold text-white">
                {state.series.userWins} – {state.series.cpuWins}
              </p>
              <p className="mt-1 text-sm text-green-400">
                🔥 {state.round} win{state.round !== 1 ? " streak" : ""}
              </p>
            </div>

            <div className="flex flex-wrap justify-center gap-2">
              {state.series.games.map((g) => (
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

            {/* Tier promotion message */}
            {tierChanged && nextTier && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 px-4 py-3 text-center">
                <p className="text-xs font-bold uppercase tracking-widest text-amber-400">Tier Up!</p>
                <p className="mt-1 text-sm text-white">
                  <span className={tier.color}>{tier.emoji} {tier.name}</span>
                  {" → "}
                  <span className={nextTier.color}>{nextTier.emoji} {nextTier.name}</span>
                </p>
              </div>
            )}

            <p className="text-xs text-neutral-500">
              Next: Round {state.round + 1}
              {nextTier && (
                <> · <span className={nextTier.color}>{nextTier.name}</span> · {DIFFICULTY_LABELS[nextTier.difficulty]} CPU</>
              )}
            </p>

            <button
              onClick={nextRound}
              className="rounded-xl bg-amber-500 px-6 py-2.5 text-sm font-bold text-black transition hover:bg-amber-400 active:scale-[0.98]"
            >
              Next Round →
            </button>
          </div>
        )}

        {/* Eliminated */}
        {state.phase === "eliminated" && state.series && (
          <div className="flex flex-col items-center gap-4">
            <div className="rounded-2xl border border-red-500/40 bg-red-500/5 px-6 py-5 text-center">
              <p className="text-xs font-bold uppercase tracking-widest text-red-400">Eliminated</p>
              <p className="mt-1 text-3xl font-extrabold text-white">
                {state.series.userWins} – {state.series.cpuWins}
              </p>
              <p className="mt-2 text-lg font-bold text-neutral-300">
                🔥 Final streak: {state.round - 1} win{state.round - 1 !== 1 ? "s" : ""}
              </p>
              <p className="mt-1 text-xs text-neutral-500">
                Reached: <span className={tier.color}>{tier.emoji} {tier.name} Tier</span> · Round {roundNum}
              </p>
            </div>

            <div className="flex flex-wrap justify-center gap-2">
              {state.series.games.map((g) => (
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

            {/* Run summary */}
            {state.results.length > 0 && (
              <div className="w-full rounded-xl border border-neutral-800 bg-neutral-900/40 px-4 py-3">
                <p className="mb-2 text-xs font-bold uppercase tracking-widest text-neutral-500">Run Summary</p>
                <div className="flex flex-col gap-1">
                  {state.results.map((r) => (
                    <div key={r.round} className="flex items-center justify-between text-xs">
                      <span className="text-neutral-400">
                        R{r.round} · {poolName(r.poolId)} ·{" "}
                        <span className={DIFFICULTY_COLORS[r.difficulty] ?? "text-neutral-400"}>{r.tierName}</span>
                      </span>
                      <span className={r.series.winner === "user" ? "font-bold text-green-400" : "font-bold text-red-400"}>
                        {r.series.userWins}–{r.series.cpuWins}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex gap-3">
              <button
                onClick={restart}
                className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-black transition hover:bg-amber-400"
              >
                Try Again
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

        {d && d.draftHistory.length > 0 && <SimpleDraftHistory history={d.draftHistory} />}
      </main>
    </>
  );
}
