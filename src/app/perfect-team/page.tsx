"use client";

import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import SiteHeader from "@/components/site/SiteHeader";
import PerfectTeamBoard from "@/components/modes/PerfectTeamBoard";
import PageSkeleton from "@/components/ui/PageSkeleton";
import { PoolLabel } from "@/components/ui/TeamBadge";
import { PERFECT_BUDGET, pricePool } from "@/domain/modes/perfectTeam";
import { currentDay } from "@/domain/progression/missions";
import { drawPool, isValidPoolId } from "@/domain/players/pools";
import { viablePools } from "@/domain/players/randomPool";
import { withSeed } from "@/domain/rng";

export default function PerfectTeamPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PerfectTeamInner />
    </Suspense>
  );
}

/** A number from a string, for picking today's pool the same way for everyone. */
function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/**
 * Perfect Team (src/domain/modes/perfectTeam): today's puzzle by default, the
 * same pool and prices for everyone; ?category= plays that pool, ?n= a new
 * draw of it.
 */
function PerfectTeamInner() {
  const params = useSearchParams();
  const today = currentDay();
  const requested = params.get("category");
  const n = params.get("n");
  const category = useMemo(() => {
    if (requested && isValidPoolId(requested)) return requested;
    const pools = viablePools();
    return pools[hash(`perfect-${today}`) % pools.length];
  }, [requested, today]);
  const isDaily = !requested && !n;
  const seed = isDaily ? `perfect-team-${today}` : `perfect-team-${category}-${n ?? "0"}`;
  const priced = useMemo(() => withSeed(seed, () => pricePool(drawPool(category))), [seed, category]);
  const [round, setRound] = useState(0);

  const again = `/perfect-team?category=${category}&n=${Date.now()}`;
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-4xl flex-col gap-5 px-4 py-6">
        <div className="flex flex-col gap-1">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-violet-300">
            {isDaily ? "Today's puzzle" : "Perfect Team"}
          </p>
          <h1 className="text-2xl font-extrabold text-white">
            Perfect Team · <PoolLabel id={category} />
          </h1>
          <p className="text-sm text-neutral-400">
            No opponent, no bidding. Every player has a price and you have ${PERFECT_BUDGET}. Pick the five who make the
            best team; chemistry counts and everyone plays his best position.
          </p>
        </div>
        <PerfectTeamBoard
          key={`${seed}-${round}`}
          priced={priced}
          category={category}
          actions={
            <>
              <button
                onClick={() => setRound((r) => r + 1)}
                className="min-h-11 rounded-xl border border-neutral-700 px-4 text-sm font-bold text-neutral-200 hover:bg-white/5"
              >
                Try this one again
              </button>
              <Link
                href={again}
                className="flex min-h-11 items-center rounded-xl bg-brand-500 px-4 text-sm font-extrabold text-neutral-950 hover:bg-brand-400"
              >
                New puzzle
              </Link>
            </>
          }
        />
      </main>
    </>
  );
}
