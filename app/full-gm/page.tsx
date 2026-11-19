"use client";

import { Suspense, useEffect, useMemo, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import DraftBoard from "@/components/draft/DraftBoard";
import ModeResults, { ResultButton } from "@/components/draft/ModeResults";
import ModeSaveIndicator from "@/components/ModeSaveIndicator";
import { createModeDraft } from "@/lib/draft";
import {
  GM_BUDGET,
  GM_POOL_SIZE,
  GM_POSITIONS,
  GM_POSITION_LABELS,
  designateStars,
  gmImpact,
  gmTeamStrength,
  simulateGmSeries,
  type StarDesignation,
} from "@/lib/fullGm";
import { serializeModeRoster } from "@/lib/modeSave";
import { getPool, isValidPoolId, poolName } from "@/lib/pools";
import { pickRandomPool } from "@/lib/randomPool";
import { random, setSeed } from "@/lib/rng";
import type { Roster } from "@/lib/types";
import { useModeDraft } from "@/lib/useModeDraft";

export default function FullGmPage() {
  return (
    <Suspense fallback={null}>
      <FullGmInner />
    </Suspense>
  );
}

// Full GM is always played against an All-Star CPU.
const DIFFICULTY = "all-star" as const;
const SLOT_NAMES = GM_POSITIONS.map((p) => GM_POSITION_LABELS[p]);

function StarLine({ label, roster, stars }: { label: string; roster: Roster; stars: StarDesignation }) {
  const star = roster[stars.starIndex]?.player.name;
  const coStars = stars.coStarIndices.map((i) => roster[i]?.player.name).filter(Boolean);
  return (
    <p className="text-xs text-neutral-400">
      <span className="font-semibold text-neutral-300">{label}:</span> ⭐ {star ?? "—"}
      {coStars.length > 0 && <> · 🌟 {coStars.join(", ")}</>}
    </p>
  );
}

function FullGmInner() {
  const router = useRouter();
  const params = useSearchParams();
  const { draft, setDraft, bid, pass, place } = useModeDraft(null);
  const initRef = useRef(false);

  // 13-man rosters: 26 players from the pool, $100 each.
  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;
    const requested = params.get("category");
    const poolId = requested && isValidPoolId(requested) ? requested : pickRandomPool(GM_POOL_SIZE);
    setSeed(`fullgm-${Date.now()}`);
    const pool = [...getPool(poolId)].sort(() => random("gm-shuffle") - 0.5).slice(0, GM_POOL_SIZE);
    if (pool.length < GM_POOL_SIZE) {
      router.replace("/full-gm?category=legends");
      return;
    }
    setDraft(
      createModeDraft({
        category: poolId,
        pool,
        difficulty: DIFFICULTY,
        rules: "full-gm",
        userBudget: GM_BUDGET,
        cpuBudget: GM_BUDGET,
      })
    );
  }, [params, router, setDraft]);

  const done = draft?.phase === "done";
  const series = useMemo(() => (draft && done ? simulateGmSeries(draft.userRoster, draft.cpuRoster, undefined, draft.category) : null), [draft, done]);

  if (!draft) {
    return <main className="flex min-h-screen items-center justify-center text-neutral-500">Building the front office…</main>;
  }

  if (!done || !series) {
    return (
      <DraftBoard
        draft={draft}
        categoryName={`📋 Full GM · ${poolName(draft.category)}`}
        onBid={bid}
        onPass={pass}
        onPlace={place}
        top={
          <div className="rounded-xl border border-blue-500/25 bg-blue-500/5 px-4 py-2.5 text-center text-xs text-blue-300">
            13-man roster, $100 each. Starters count fully, the bench less the deeper it goes. Your best player becomes the
            Star (2×), the next two Co-Stars (1.5×).
          </div>
        }
      />
    );
  }

  const won = series.winner === "user";
  const userStrength = gmTeamStrength(draft.userRoster, draft.category);
  const cpuStrength = gmTeamStrength(draft.cpuRoster, draft.category);
  const stars = { user: designateStars(draft.userRoster), cpu: designateStars(draft.cpuRoster) };

  return (
    <ModeResults
      draft={draft}
      series={series}
      userStrength={userStrength}
      cpuStrength={cpuStrength}
      rowNote={(side, i) => {
        const { multiplier, role } = gmImpact(i, stars[side]);
        const text = `${role === "star" ? "⭐ " : role === "costar" ? "🌟 " : ""}×${+multiplier.toFixed(2)}`;
        return { text, tone: role === "star" ? "star" : role === "costar" ? "costar" : multiplier >= 0.6 ? "plain" : "dim" };
      }}
      status={
        <div className="flex flex-col gap-2 rounded-xl border border-blue-500/25 bg-blue-500/5 px-4 py-3 text-center">
          <StarLine label="Your stars" roster={draft.userRoster} stars={stars.user} />
          <StarLine label="CPU stars" roster={draft.cpuRoster} stars={stars.cpu} />
          <p className="text-[11px] text-neutral-500">
            How much each player counts: starters ×1 · 6th ×0.8 · 7th ×0.6 · 8th ×0.4 · 9th–10th ×0.2 · 11th–13th ×0.1. The
            Star doubles theirs (⭐), Co-Stars get ×1.5 (🌟).
          </p>
        </div>
      }
      save={
        <ModeSaveIndicator
          difficulty={DIFFICULTY}
          params={{
            mode: "full-gm",
            category: draft.category,
            userRoster: serializeModeRoster(draft.userRoster, SLOT_NAMES),
            cpuRoster: serializeModeRoster(draft.cpuRoster, SLOT_NAMES),
            userAvgRating: userStrength,
            cpuAvgRating: cpuStrength,
            seriesResult: `${Math.max(series.userWins, series.cpuWins)}-${Math.min(series.userWins, series.cpuWins)}`,
            userWon: won,
            draftHistory: draft.history,
          }}
        />
      }
      actions={
        <>
          <div className="flex gap-2">
            <ResultButton onClick={() => (window.location.href = `/full-gm?category=${draft.category}&t=${Date.now()}`)}>
              Run it back
            </ResultButton>
            <ResultButton variant="secondary" onClick={() => (window.location.href = `/full-gm?t=${Date.now()}`)}>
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
