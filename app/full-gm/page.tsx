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
  FACILITY_TIERS,
  designateStars,
  facilityFor,
  gmTeamStrength,
  simulateGmSeries,
  type StarDesignation,
} from "@/lib/fullGm";
import { historyOf, serializeModeRoster, seriesLogOf } from "@/lib/modeSave";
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

/**
 * The facility tiers, lit up to what this much money left buys. During the
 * draft it reads "if you stopped spending now"; tiers above what you have
 * left are out of reach.
 */
function FacilitiesStrip({ moneyLeft, live }: { moneyLeft: number; live: boolean }) {
  const current = facilityFor(moneyLeft);
  return (
    <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3 py-2.5">
      <p className="text-center text-xs text-emerald-200/90">
        🏟️ Money left after the draft builds facilities, a boost for the whole team.{" "}
        <span className="font-semibold text-white">
          {live ? "If you stopped spending now: " : `$${moneyLeft} left: `}
          {current.bonus > 0 ? `${current.name} +${current.bonus}` : "none yet"}
        </span>
      </p>
      <div className="mt-2 grid grid-cols-5 gap-1">
        {FACILITY_TIERS.slice(1).map((t) => {
          const isCurrent = t === current;
          const reachable = moneyLeft >= t.min;
          return (
            <div
              key={t.name}
              className={`rounded-md border px-1 py-1 text-center ${
                isCurrent
                  ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                  : reachable
                    ? "border-emerald-500/20 text-emerald-300/70"
                    : "border-neutral-800 text-neutral-600"
              }`}
            >
              <p className="font-mono text-[11px] font-bold">+{t.bonus}</p>
              <p className="truncate text-[9px] leading-tight sm:text-[10px]">{t.name}</p>
              <p className="text-[9px] opacity-80">${t.min}+</p>
            </div>
          );
        })}
      </div>
    </div>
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
  const series = useMemo(
    () =>
      draft && done
        ? simulateGmSeries(draft.userRoster, draft.cpuRoster, undefined, draft.category, { user: draft.userBudget, cpu: draft.cpuBudget })
        : null,
    [draft, done]
  );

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
          <div className="flex flex-col gap-2">
            <div className="rounded-xl border border-blue-500/25 bg-blue-500/5 px-4 py-2.5 text-center text-xs text-blue-300">
              13-man roster, $100 each. Starters count fully, the bench less the deeper it goes. Your best player becomes the
              Star (2×), the next two Co-Stars (1.5×).
            </div>
            <FacilitiesStrip moneyLeft={draft.userBudget} live />
          </div>
        }
      />
    );
  }

  const won = series.winner === "user";
  const userFacility = facilityFor(draft.userBudget);
  const cpuFacility = facilityFor(draft.cpuBudget);
  const userStrength = gmTeamStrength(draft.userRoster, draft.category) + userFacility.bonus;
  const cpuStrength = gmTeamStrength(draft.cpuRoster, draft.category) + cpuFacility.bonus;
  const stars = { user: designateStars(draft.userRoster), cpu: designateStars(draft.cpuRoster) };

  return (
    <ModeResults
      draft={draft}
      series={series}
      userStrength={userStrength}
      cpuStrength={cpuStrength}
      status={
        <div className="flex flex-col gap-2 rounded-xl border border-blue-500/25 bg-blue-500/5 px-4 py-3 text-center">
          <StarLine label="Your stars" roster={draft.userRoster} stars={stars.user} />
          <StarLine label="CPU stars" roster={draft.cpuRoster} stars={stars.cpu} />
          <p className="text-xs text-neutral-400">
            <span className="font-semibold text-neutral-300">🏟️ Facilities:</span> you ${draft.userBudget} left →{" "}
            <span className={userFacility.bonus ? "font-semibold text-emerald-400" : ""}>
              {userFacility.bonus ? `${userFacility.name} +${userFacility.bonus}` : "none"}
            </span>
            {" · "}CPU ${draft.cpuBudget} left →{" "}
            <span className={cpuFacility.bonus ? "font-semibold text-emerald-400" : ""}>
              {cpuFacility.bonus ? `${cpuFacility.name} +${cpuFacility.bonus}` : "none"}
            </span>
          </p>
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
            draftHistory: historyOf(draft.history),
            seriesLog: seriesLogOf(series),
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
