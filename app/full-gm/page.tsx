"use client";

import { parseDifficulty, type CpuDifficulty } from "@/lib/cpu";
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
const DEFAULT_DIFFICULTY: CpuDifficulty = "all-star";
const SLOT_NAMES = GM_POSITIONS.map((p) => GM_POSITION_LABELS[p]);

/** A labelled line in the results' front-office card. */
function OfficeRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-[9px] font-bold uppercase tracking-widest text-neutral-600">{label}</p>
      <div className="mt-0.5 text-[13px] leading-snug text-neutral-200">{children}</div>
    </div>
  );
}

/** One side of the results' front-office card: stars and facilities. */
function FrontOffice({ title, accent, roster, stars, moneyLeft }: { title: string; accent: string; roster: Roster; stars: StarDesignation; moneyLeft: number }) {
  const star = roster[stars.starIndex]?.player.name;
  const coStars = stars.coStarIndices.map((i) => roster[i]?.player.name).filter(Boolean) as string[];
  const facility = facilityFor(moneyLeft);
  return (
    <div className="flex min-w-0 flex-col gap-2.5 px-3 py-3 sm:px-5">
      <p className={`text-[10px] font-bold uppercase tracking-widest ${accent}`}>{title}</p>
      <OfficeRow label="Star · ×2">
        <span className="font-semibold text-white">⭐ {star ?? "—"}</span>
      </OfficeRow>
      <OfficeRow label="Co-Stars · ×1.5">
        {coStars.length ? coStars.map((n) => <p key={n} className="truncate">🌟 {n}</p>) : "—"}
      </OfficeRow>
      <OfficeRow label="Facilities">
        {facility.bonus > 0 ? (
          <span className="font-semibold text-emerald-400">
            {facility.name} +{facility.bonus}
          </span>
        ) : (
          <span className="text-neutral-500">None</span>
        )}
        <span className="ml-1.5 text-[11px] text-neutral-500">${moneyLeft} left</span>
      </OfficeRow>
    </div>
  );
}

const WEIGHT_CHIPS = ["Starters ×1", "6th ×0.8", "7th ×0.6", "8th ×0.4", "9th–10th ×0.2", "11th–13th ×0.1"];

/** The three rules of Full GM, as tiles above the draft board. */
function RuleTiles() {
  const tiles = [
    { big: "13", small: "players, $100 each" },
    { big: "×1 → ×0.1", small: "starters down to the deep bench" },
    { big: "⭐ ×2", small: "your best player; next two 🌟 ×1.5" },
  ];
  return (
    <div className="grid grid-cols-3 divide-x divide-blue-500/15">
      {tiles.map((t) => (
        <div key={t.small} className="px-2 py-2.5 text-center">
          <p className="font-mono text-sm font-bold text-blue-200 sm:text-base">{t.big}</p>
          <p className="mt-0.5 text-[10px] leading-tight text-neutral-500 sm:text-[11px]">{t.small}</p>
        </div>
      ))}
    </div>
  );
}

/**
 * Facilities as a meter: five tiers in one bar, filled up to what the money
 * you have left buys right now ("if you stopped spending now").
 */
function FacilitiesMeter({ moneyLeft }: { moneyLeft: number }) {
  const current = facilityFor(moneyLeft);
  const tiers = FACILITY_TIERS.slice(1);
  return (
    <div className="px-3 py-3 sm:px-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold text-white">🏟️ Facilities</p>
          <p className="text-[10px] text-neutral-500 sm:text-[11px]">Money you don&apos;t spend boosts your whole team</p>
        </div>
        <span
          className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
            current.bonus > 0 ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" : "border-neutral-700 text-neutral-500"
          }`}
        >
          {current.bonus > 0 ? `${current.name} +${current.bonus}` : "None yet"}
        </span>
      </div>
      <div className="mt-2.5 grid grid-cols-5 gap-1">
        {tiers.map((t) => {
          const lit = moneyLeft >= t.min;
          return (
            <div key={t.name} title={t.name} className="text-center">
              <div className={`h-1.5 rounded-full ${lit ? "bg-emerald-400" : "bg-neutral-800"}`} />
              <p className={`mt-1 font-mono text-[11px] font-bold ${t === current ? "text-emerald-300" : lit ? "text-emerald-400/60" : "text-neutral-600"}`}>
                +{t.bonus}
              </p>
              <p className="text-[9px] text-neutral-600">${t.min}+ left</p>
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
  // Custom games vs a CPU pass ?diff=; the mode's own default otherwise.
  const DIFFICULTY = parseDifficulty(params.get("diff"), DEFAULT_DIFFICULTY);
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
  }, [params, router, setDraft, DIFFICULTY]);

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
          <div className="overflow-hidden rounded-2xl border border-blue-500/20 bg-blue-500/[0.03]">
            <RuleTiles />
            <div className="border-t border-blue-500/15">
              <FacilitiesMeter moneyLeft={draft.userBudget} />
            </div>
          </div>
        }
      />
    );
  }

  const won = series.winner === "user";
  const userStrength = gmTeamStrength(draft.userRoster, draft.category) + facilityFor(draft.userBudget).bonus;
  const cpuStrength = gmTeamStrength(draft.cpuRoster, draft.category) + facilityFor(draft.cpuBudget).bonus;
  const stars = { user: designateStars(draft.userRoster), cpu: designateStars(draft.cpuRoster) };

  return (
    <ModeResults
      draft={draft}
      series={series}
      userStrength={userStrength}
      cpuStrength={cpuStrength}
      status={
        <div className="overflow-hidden rounded-2xl border border-blue-500/20 bg-blue-500/[0.03]">
          <div className="grid grid-cols-2 divide-x divide-blue-500/15">
            <FrontOffice title="Your front office" accent="text-amber-400" roster={draft.userRoster} stars={stars.user} moneyLeft={draft.userBudget} />
            <FrontOffice title="CPU front office" accent="text-neutral-400" roster={draft.cpuRoster} stars={stars.cpu} moneyLeft={draft.cpuBudget} />
          </div>
          <div className="flex flex-wrap justify-center gap-1 border-t border-blue-500/15 px-3 py-2">
            {WEIGHT_CHIPS.map((c) => (
              <span key={c} className="rounded-md bg-neutral-900 px-1.5 py-0.5 font-mono text-[10px] text-neutral-500">
                {c}
              </span>
            ))}
          </div>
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
