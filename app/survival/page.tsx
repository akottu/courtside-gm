"use client";

import { PoolLabel } from "@/components/TeamBadge";
import Icon, { EmojiIcon, IconText } from "@/components/Icon";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import DraftBoard from "@/components/draft/DraftBoard";
import ModeResults, { ResultButton } from "@/components/draft/ModeResults";
import ModeSaveIndicator from "@/components/ModeSaveIndicator";
import { chemistryBoost } from "@/lib/chemistry";
import { DIFFICULTY_COLORS, DIFFICULTY_LABELS, type CpuDifficulty } from "@/lib/cpu";
import { createModeDraft, rulesOf } from "@/lib/draft";
import { historyOf, serializeModeRoster, seriesLogOf } from "@/lib/modeSave";
import { drawPool, poolName } from "@/lib/pools";
import { pickRandomPool } from "@/lib/randomPool";
import { setSeed } from "@/lib/rng";
import { simulateSeries, SURVIVAL_NOISE_SCALE, teamStrength } from "@/lib/simulation";
import { useModeDraft } from "@/lib/useModeDraft";

export default function SurvivalPage() {
  return (
    <Suspense fallback={null}>
      <SurvivalInner />
    </Suspense>
  );
}

// Survival (the single-player streak mode, called Gauntlet before Nov 25 2026):
// a fresh draft every round against a tougher CPU, until you lose a series.
// Games are still saved as mode "gauntlet" so streaks carry over and the
// games.mode check constraint doesn't need to change.

// ── 7 tiers, 5 rounds each; Legend runs until you lose ─────
const SURVIVAL_TIERS: { name: string; difficulty: CpuDifficulty; color: string; emoji: string; rounds: number }[] = [
  { name: "Rookie", difficulty: "rookie", color: "text-green-400", emoji: "🌱", rounds: 5 },
  { name: "Pro", difficulty: "pro", color: "text-green-300", emoji: "⚡", rounds: 5 },
  { name: "Starter", difficulty: "starter", color: "text-amber-400", emoji: "🏀", rounds: 5 },
  { name: "All-Star", difficulty: "all-star", color: "text-amber-300", emoji: "⭐", rounds: 5 },
  { name: "Superstar", difficulty: "superstar", color: "text-red-400", emoji: "💫", rounds: 5 },
  { name: "Hall of Fame", difficulty: "hall-of-fame", color: "text-red-500", emoji: "🏛️", rounds: 5 },
  { name: "Legend", difficulty: "legend", color: "text-purple-400", emoji: "👑", rounds: Infinity },
];

function tierIndexForRound(round: number): number {
  let acc = 0;
  for (let i = 0; i < SURVIVAL_TIERS.length; i++) {
    acc += SURVIVAL_TIERS[i].rounds === Infinity ? Infinity : SURVIVAL_TIERS[i].rounds;
    if (round <= acc) return i;
  }
  return SURVIVAL_TIERS.length - 1;
}

const tierForRound = (round: number) => SURVIVAL_TIERS[tierIndexForRound(round)];

function roundInTier(round: number): number {
  let acc = 0;
  for (const tier of SURVIVAL_TIERS) {
    if (tier.rounds === Infinity || round <= acc + tier.rounds) return round - acc;
    acc += tier.rounds;
  }
  return round;
}

// ── Run persistence (resume a run later) ────────────────────────────
interface RoundResult {
  round: number;
  poolId: string;
  difficulty: CpuDifficulty;
  tierName: string;
  series: { userWins: number; cpuWins: number; winner: "user" | "cpu" };
}

interface SavedRun {
  round: number;
  results: RoundResult[];
}

const SAVE_KEY = "cgm-gauntlet-run"; // kept so runs from before the rename resume

function saveRun(run: SavedRun) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(run));
  } catch {}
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
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {}
}

const wins = (n: number) => `${n} win${n === 1 ? "" : "s"}`;

function TierProgress({ round, poolId }: { round: number; poolId: string }) {
  const tier = tierForRound(round);
  const tierIdx = tierIndexForRound(round);
  return (
    <div className="rounded-xl border border-neutral-800 bg-neutral-900/40 px-4 py-3">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <EmojiIcon emoji={tier.emoji} className={`text-lg ${tier.color}`} />
          <span className={`text-sm font-bold ${tier.color}`}>{tier.name} Tier</span>
          <span className="text-xs text-neutral-500">
            Round {roundInTier(round)}/{tier.rounds === Infinity ? "∞" : tier.rounds}
          </span>
        </div>
        <span className={`text-xs font-bold ${DIFFICULTY_COLORS[tier.difficulty] ?? "text-neutral-400"}`}>
          {DIFFICULTY_LABELS[tier.difficulty] ?? tier.difficulty} CPU
        </span>
      </div>
      <div className="flex gap-1">
        {SURVIVAL_TIERS.map((t, i) => (
          <div
            key={t.name}
            title={t.name}
            className={`h-1.5 flex-1 rounded-full ${i === tierIdx ? "bg-amber-500" : i < tierIdx ? "bg-green-500/60" : "bg-neutral-800"}`}
          />
        ))}
      </div>
      <p className="mt-1.5 text-center text-xs text-neutral-500">
        <PoolLabel id={poolId} name={`${poolName(poolId)} Pool`} />
        {round > 1 && <> · <Icon name="local_fire_department" /> {wins(round - 1)}</>}
      </p>
    </div>
  );
}

function SurvivalInner() {
  const { draft, setDraft, bid, pass, place } = useModeDraft(null);
  const [run, setRun] = useState<SavedRun | null>(null);
  const [resumeOffer, setResumeOffer] = useState<SavedRun | null>(null);
  const recordedRound = useRef<number | null>(null);

  const startRound = useCallback(
    (round: number, results: RoundResult[]) => {
      setSeed(`gauntlet-${Date.now()}-r${round}`);
      const poolId = pickRandomPool();
      setDraft(createModeDraft({ category: poolId, pool: drawPool(poolId), difficulty: tierForRound(round).difficulty }));
      setRun({ round, results });
      recordedRound.current = null;
      window.scrollTo(0, 0);
    },
    [setDraft]
  );

  // localStorage is read after mount so the server and client renders agree.
  useEffect(() => {
    const saved = loadRun();
    if (saved) setResumeOffer(saved);
    else startRound(1, []);
  }, [startRound]);

  const done = draft?.phase === "done";
  const round = run?.round ?? 0;
  // Keyed on the round number, not the run object: recording the result
  // updates the run, and the series must not be re-simulated when it does.
  const series = useMemo(
    () =>
      draft && done && round
        ? simulateSeries(draft.userRoster, draft.cpuRoster, draft.category, `gnt-r${round}`, { noiseScale: SURVIVAL_NOISE_SCALE })
        : null,
    [draft, done, round]
  );

  // Record the finished round once: a win saves progress (so a closed tab
  // resumes at the next round), a loss ends the run.
  useEffect(() => {
    if (!series || !run || !draft || recordedRound.current === run.round) return;
    recordedRound.current = run.round;
    const tier = tierForRound(run.round);
    const results = [
      ...run.results,
      {
        round: run.round,
        poolId: draft.category,
        difficulty: tier.difficulty,
        tierName: tier.name,
        series: { userWins: series.userWins, cpuWins: series.cpuWins, winner: series.winner },
      },
    ];
    setRun({ round: run.round, results });
    if (series.winner === "user") saveRun({ round: run.round + 1, results });
    else clearRun();
  }, [series, run, draft]);

  if (resumeOffer && !run) {
    const t = tierForRound(resumeOffer.round);
    return (
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center gap-6 px-4 py-10">
        <div className="text-center">
          <span className="text-4xl text-lime-400"><Icon name="hourglass_top" /></span>
          <h1 className="mt-2 text-2xl font-extrabold text-white">Survival Run in Progress</h1>
          <p className="mt-2 text-sm text-neutral-400">
            <span className={t.color}>
              <EmojiIcon emoji={t.emoji} /> {t.name} Tier
            </span>
            {" · "}Round {roundInTier(resumeOffer.round)}
            {" · "}
            {wins(resumeOffer.round - 1)}
          </p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => startRound(resumeOffer.round, resumeOffer.results)}
            className="rounded-xl bg-amber-500 px-6 py-3 text-sm font-bold text-black transition hover:bg-amber-400"
          >
            Resume Run
          </button>
          <button
            onClick={() => {
              clearRun();
              startRound(1, []);
            }}
            className="rounded-xl border border-neutral-700 bg-neutral-800 px-6 py-3 text-sm font-bold text-neutral-300 transition hover:bg-neutral-700"
          >
            New Run
          </button>
        </div>
      </main>
    );
  }

  if (!draft || !run) {
    return <main className="flex min-h-screen items-center justify-center text-neutral-500">Setting up Survival…</main>;
  }

  if (!done || !series) {
    return (
      <DraftBoard
        draft={draft}
        categoryName={`⏳ Survival · Round ${run.round}`}
        onBid={bid}
        onPass={pass}
        onPlace={place}
        top={<TierProgress round={run.round} poolId={draft.category} />}
      />
    );
  }

  const won = series.winner === "user";
  const tier = tierForRound(run.round);
  const nextTier = tierForRound(run.round + 1);
  const tierUp = won && nextTier.name !== tier.name;
  const userStrength = teamStrength(draft.userRoster) + chemistryBoost(draft.userRoster, draft.category);
  const cpuStrength = teamStrength(draft.cpuRoster) + chemistryBoost(draft.cpuRoster, draft.category);
  const labels = rulesOf(draft).slotLabels as string[];
  const streak = won ? run.round : run.round - 1;

  const status = (
    <div className="flex flex-col gap-3">
      <TierProgress round={run.round} poolId={draft.category} />
      <div
        className={`rounded-2xl border px-6 py-4 text-center ${
          won ? "border-green-500/40 bg-green-500/5" : "border-red-500/40 bg-red-500/5"
        }`}
      >
        <p className={`text-xs font-bold uppercase tracking-widest ${won ? "text-green-400" : "text-red-400"}`}>
          <IconText text={won ? `${tier.emoji} ${tier.name} Tier — Round ${roundInTier(run.round)} cleared` : "Eliminated"} />
        </p>
        <p className="mt-1 text-lg font-bold text-white"><Icon name="local_fire_department" className="text-red-400" /> {won ? `${wins(streak)} in a row` : `Final streak: ${wins(streak)}`}</p>
        {won && (
          <p className="mt-1 text-xs text-neutral-500">
            Next: Round {run.round + 1} · <span className={nextTier.color}>{nextTier.name}</span> ·{" "}
            {DIFFICULTY_LABELS[nextTier.difficulty]} CPU
          </p>
        )}
      </div>
      {tierUp && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 px-4 py-3 text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-amber-400">Tier Up!</p>
          <p className="mt-1 text-sm text-white">
            <span className={tier.color}>
              <EmojiIcon emoji={tier.emoji} /> {tier.name}
            </span>
            {" "}<Icon name="arrow_forward" />{" "}
            <span className={nextTier.color}>
              <EmojiIcon emoji={nextTier.emoji} /> {nextTier.name}
            </span>
          </p>
        </div>
      )}
    </div>
  );

  return (
    <ModeResults
      // Remount per round so each round saves (and pays out) on its own.
      key={run.round}
      draft={draft}
      series={series}
      userStrength={userStrength}
      cpuStrength={cpuStrength}
      recapSeries={series}
      resultText={
        won
          ? `ROUND ${run.round} CLEARED ${series.userWins}-${series.cpuWins}!`
          : `ELIMINATED ${series.userWins}-${series.cpuWins}`
      }
      status={status}
      save={
        <ModeSaveIndicator
          difficulty={tier.difficulty}
          params={{
            mode: "gauntlet", // Survival's saved games keep the old id
            category: draft.category,
            userRoster: serializeModeRoster(draft.userRoster, labels),
            cpuRoster: serializeModeRoster(draft.cpuRoster, labels),
            userAvgRating: userStrength,
            cpuAvgRating: cpuStrength,
            seriesResult: `${Math.max(series.userWins, series.cpuWins)}-${Math.min(series.userWins, series.cpuWins)}`,
            userWon: won,
            draftHistory: historyOf(draft.history),
            seriesLog: seriesLogOf(series),
          }}
        />
      }
      actions={
        <>
          {won ? (
            <ResultButton onClick={() => startRound(run.round + 1, run.results)}>Next Round <Icon name="arrow_forward" /></ResultButton>
          ) : (
            <ResultButton
              onClick={() => {
                clearRun();
                startRound(1, []);
              }}
            >
              Run it back
            </ResultButton>
          )}
          <ResultButton variant="quiet" onClick={() => (window.location.href = "/")}>
            Home
          </ResultButton>
        </>
      }
    >
      {run.results.length > 0 && (
        <div className="rounded-2xl border border-neutral-800 bg-neutral-900/60 px-5 py-4">
          <p className="mb-2 text-xs font-bold uppercase tracking-widest text-amber-400">Run so far</p>
          <div className="flex flex-col gap-1">
            {run.results.map((r) => (
              <div key={r.round} className="flex items-center justify-between text-xs">
                <span className="text-neutral-400">
                  R{r.round} · <PoolLabel id={r.poolId} /> ·{" "}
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
    </ModeResults>
  );
}
