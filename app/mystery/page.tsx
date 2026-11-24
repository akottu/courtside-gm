"use client";

import { parseDifficulty, type CpuDifficulty } from "@/lib/cpu";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import DraftBoard from "@/components/draft/DraftBoard";
import ModeResults, { ResultButton } from "@/components/draft/ModeResults";
import ModeSaveIndicator from "@/components/ModeSaveIndicator";
import PlayerSilhouette from "@/components/PlayerSilhouette";
import { chemistryBoost } from "@/lib/chemistry";
import { createModeDraft, rulesOf } from "@/lib/draft";
import { historyOf, serializeModeRoster, seriesLogOf } from "@/lib/modeSave";
import { drawPool, isValidPoolId, poolName } from "@/lib/pools";
import { pickRandomPool } from "@/lib/randomPool";
import { setSeed } from "@/lib/rng";
import { simulateSeries, teamStrength } from "@/lib/simulation";
import { getTier } from "@/lib/tiers";
import type { Player } from "@/lib/types";
import { useModeDraft } from "@/lib/useModeDraft";

export default function MysteryPage() {
  return (
    <Suspense fallback={null}>
      <MysteryInner />
    </Suspense>
  );
}

const DEFAULT_DIFFICULTY: CpuDifficulty = "starter";

// ── Hint system ──────────────────────────────────────────────────
// Each hint costs budget dollars and reveals one thing about the hidden player.
const HINT_COSTS = {
  position: 1, // primary position (PG/SG/SF/PF/C)
  era: 1, // era (2020s, 1990s…)
  team: 1, // primary team
  tier: 2, // tier (Bronze/Silver/Gold/Diamond)
  rating: 3, // exact rating
} as const;

type HintType = keyof typeof HINT_COSTS;
type Hints = Record<HintType, boolean>;
const NO_HINTS: Hints = { position: false, era: false, team: false, tier: false, rating: false };

function MysteryCard({ player, hints }: { player: Player; hints: Hints }) {
  const tier = getTier(player.rating);
  const none = !Object.values(hints).some(Boolean);
  return (
    <div className="w-full max-w-md rounded-2xl border-2 border-purple-500/40 bg-gradient-to-b from-purple-500/5 to-neutral-950 p-4">
      <div className="flex items-center gap-3">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-neutral-900">
          {hints.team ? (
            <PlayerSilhouette
              teams={[player.teams[0]]}
              number={hints.rating || hints.tier ? player.number : 0}
              name="?"
              className="h-16 w-16 opacity-60"
            />
          ) : (
            <span className="text-2xl">❓</span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-bold leading-tight text-purple-300">Mystery Player</h3>
          <div className="mt-1 flex flex-wrap gap-1">
            {hints.position && <Chip>{player.positions[0]}</Chip>}
            {hints.era && <Chip>{player.era}</Chip>}
            {hints.team && <Chip>{player.teams[0]}</Chip>}
            {hints.tier && !hints.rating && <Chip>{tier.name} tier</Chip>}
            {none && <span className="text-xs text-neutral-600">No hints yet — buy some below.</span>}
          </div>
        </div>
        <span className="shrink-0 text-2xl font-extrabold" style={{ color: hints.rating || hints.tier ? tier.color : "#525252" }}>
          {hints.rating ? player.rating : "??"}
        </span>
      </div>
    </div>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full border border-purple-500/30 bg-purple-500/10 px-2 py-0.5 text-[10px] font-medium text-purple-300">
      {children}
    </span>
  );
}

function MysteryInner() {
  const router = useRouter();
  const params = useSearchParams();
  // Custom games vs a CPU pass ?diff=; the mode's own default otherwise.
  const DIFFICULTY = parseDifficulty(params.get("diff"), DEFAULT_DIFFICULTY);
  const { draft, setDraft, bid, pass, place } = useModeDraft(null);
  const [hints, setHints] = useState<Hints>(NO_HINTS);
  const [hintsSpent, setHintsSpent] = useState(0);
  const initRef = useRef(false);

  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;
    const requested = params.get("category");
    const poolId = requested && isValidPoolId(requested) ? requested : pickRandomPool();
    setSeed(`mystery-${Date.now()}`);
    const pool = drawPool(poolId);
    if (pool.length < 10) {
      router.replace("/");
      return;
    }
    setDraft(createModeDraft({ category: poolId, pool, difficulty: DIFFICULTY }));
  }, [params, router, setDraft, DIFFICULTY]);

  // Hints belong to the player up for bid: a new player starts with none.
  const currentId = draft?.currentPlayer?.id;
  useEffect(() => {
    setHints(NO_HINTS);
  }, [currentId]);

  const buyHint = useCallback(
    (hint: HintType) => {
      const cost = HINT_COSTS[hint];
      if (!draft || draft.phase !== "bidding" || hints[hint] || draft.userBudget < cost) return;
      setHints((h) => ({ ...h, [hint]: true }));
      setHintsSpent((s) => s + cost);
      setDraft((d) => (d ? { ...d, userBudget: d.userBudget - cost } : d));
    },
    [draft, hints, setDraft]
  );

  const done = draft?.phase === "done";
  const series = useMemo(
    () => (draft && done ? simulateSeries(draft.userRoster, draft.cpuRoster, draft.category, `mys-${draft.category}`) : null),
    [draft, done]
  );

  if (!draft) {
    return <main className="flex min-h-screen items-center justify-center text-neutral-500">Shuffling the mystery deck…</main>;
  }

  if (!done || !series) {
    return (
      <DraftBoard
        draft={draft}
        categoryName={`❓ Mystery · ${poolName(draft.category)}`}
        onBid={bid}
        onPass={pass}
        onPlace={place}
        renderBiddingCard={(player) => <MysteryCard player={player} hints={hints} />}
        belowCard={
          <div className="w-full">
            <p className="mb-1.5 text-center text-[10px] font-bold uppercase tracking-widest text-neutral-500">
              Buy hints · spent ${hintsSpent}
            </p>
            <div className="grid grid-cols-5 gap-1.5">
              {(Object.entries(HINT_COSTS) as [HintType, number][]).map(([hint, cost]) => (
                <button
                  key={hint}
                  onClick={() => buyHint(hint)}
                  disabled={hints[hint] || draft.userBudget < cost}
                  className={`flex flex-col items-center rounded-lg border px-1 py-2 text-center transition ${
                    hints[hint]
                      ? "border-purple-500/40 bg-purple-500/10 text-purple-400"
                      : draft.userBudget < cost
                        ? "border-neutral-900 text-neutral-600 opacity-30"
                        : "border-neutral-700 text-neutral-400 hover:border-purple-500 hover:text-purple-300"
                  }`}
                >
                  <span className="text-[10px] font-bold capitalize">{hint}</span>
                  <span className="text-[9px] text-neutral-600">{hints[hint] ? "✓" : `$${cost}`}</span>
                </button>
              ))}
            </div>
          </div>
        }
      />
    );
  }

  const userStrength = teamStrength(draft.userRoster) + chemistryBoost(draft.userRoster, draft.category);
  const cpuStrength = teamStrength(draft.cpuRoster) + chemistryBoost(draft.cpuRoster, draft.category);
  const labels = rulesOf(draft).slotLabels as string[];
  const won = series.winner === "user";

  return (
    <ModeResults
      draft={draft}
      series={series}
      userStrength={userStrength}
      cpuStrength={cpuStrength}
      recapSeries={series}
      status={
        <div className="rounded-xl border border-purple-500/30 bg-purple-500/5 px-4 py-2.5 text-center text-xs text-purple-300">
          ❓ Mystery Draft · {poolName(draft.category)} · you spent <span className="font-bold">${hintsSpent}</span> on hints
        </div>
      }
      save={
        <ModeSaveIndicator
          difficulty={DIFFICULTY}
          params={{
            mode: "mystery",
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
          <div className="flex gap-2">
            <ResultButton onClick={() => (window.location.href = `/mystery?category=${draft.category}&t=${Date.now()}`)}>
              Run it back
            </ResultButton>
            <ResultButton variant="secondary" onClick={() => (window.location.href = `/mystery?t=${Date.now()}`)}>
              New pool
            </ResultButton>
          </div>
          <ResultButton variant="quiet" onClick={() => (window.location.href = "/")}>
            Home
          </ResultButton>
        </>
      }
    />
  );
}
