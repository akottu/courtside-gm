"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Leaderboard from "@/components/Leaderboard";
import PageHeading from "@/components/play/PageHeading";
import SiteHeader from "@/components/SiteHeader";
import { useAuth } from "@/lib/AuthContext";
import { useWins } from "@/lib/useWins";
import {
  UNLOCK_TIERS,
  poolDisplayInfo,
  getUnlockProgress,
  type UnlockTier,
} from "@/lib/poolUnlocks";

type Difficulty = "all" | "stars";

/** A few highlighted pools shown as quick picks at the top. */
const QUICK_PICKS = ["modern-day", "all-stars", "2020s-stars", "lakers-legends"];

/** Pick a "featured" pool that rotates daily. */
function featuredPool(): string {
  const rotating = [
    "champions", "1990s-stars", "bulls-legends", "no-rings",
    "warriors-legends", "2010s-stars", "guards-only", "heat-legends",
    "dynasty", "celtics-legends", "big-men", "2000s-stars",
  ];
  const day = Math.floor(Date.now() / 86400000);
  return rotating[day % rotating.length];
}

function LockIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className={className ?? "h-4 w-4"}>
      <path fillRule="evenodd" d="M10 1a4.5 4.5 0 00-4.5 4.5V9H5a2 2 0 00-2 2v6a2 2 0 002 2h10a2 2 0 002-2v-6a2 2 0 00-2-2h-.5V5.5A4.5 4.5 0 0010 1zm3 8V5.5a3 3 0 10-6 0V9h6z" clipRule="evenodd" />
    </svg>
  );
}

function PoolCard({
  poolId,
  locked,
  winsNeeded,
  starsParam,
  featured,
}: {
  poolId: string;
  locked: boolean;
  winsNeeded: number;
  starsParam: string;
  featured?: boolean;
}) {
  const info = poolDisplayInfo(poolId);

  if (locked) {
    return (
      <div className="flex flex-col items-center rounded-xl border border-neutral-800 bg-neutral-900/30 px-3 py-3.5 text-center opacity-50">
        {info.emoji && <span className="text-xl grayscale">{info.emoji}</span>}
        <span className="text-sm font-bold text-neutral-500">{info.name}</span>
        <span className="mt-1 flex items-center gap-1 text-[10px] text-neutral-600">
          <LockIcon className="h-3 w-3" />
          {winsNeeded} win{winsNeeded !== 1 ? "s" : ""} to unlock
        </span>
      </div>
    );
  }

  return (
    <Link
      href={`/draft?category=${poolId}${starsParam}`}
      className={`group flex flex-col items-center rounded-xl border px-3 py-3.5 text-center transition hover:border-amber-500 hover:bg-neutral-900 ${
        featured
          ? "border-amber-500/30 bg-amber-500/5"
          : "border-neutral-800 bg-neutral-900/60"
      }`}
    >
      {info.emoji && <span className="text-xl">{info.emoji}</span>}
      <span className="text-sm font-bold text-white group-hover:text-amber-400">{info.name}</span>
      {info.description && featured && (
        <span className="mt-0.5 text-[11px] text-neutral-500">{info.description}</span>
      )}
    </Link>
  );
}

function TierSection({
  tier,
  wins,
  starsParam,
}: {
  tier: UnlockTier;
  wins: number;
  starsParam: string;
}) {
  const unlocked = wins >= tier.wins;

  return (
    <div className="w-full">
      <div className="mb-2 flex items-center justify-center gap-2">
        <h2 className="text-center text-xs font-bold uppercase tracking-widest text-neutral-500">
          {tier.label}
        </h2>
        {!unlocked && (
          <span className="flex items-center gap-1 rounded-full bg-neutral-800 px-2 py-0.5 text-[10px] font-semibold text-neutral-400">
            <LockIcon className="h-3 w-3" />
            {tier.wins} win{tier.wins !== 1 ? "s" : ""}
          </span>
        )}
      </div>
      <div className="grid w-full grid-cols-2 gap-2 sm:grid-cols-3">
        {tier.pools.map((poolId) => (
          <PoolCard
            key={poolId}
            poolId={poolId}
            locked={!unlocked}
            winsNeeded={tier.wins}
            starsParam={starsParam}
          />
        ))}
      </div>
    </div>
  );
}

export default function CpuPage() {
  const [difficulty, setDifficulty] = useState<Difficulty>("all");
  const [showAll, setShowAll] = useState(false);
  const [search, setSearch] = useState("");
  const { user } = useAuth();
  const { wins, loading: winsLoading } = useWins();
  const starsParam = difficulty === "stars" ? "&stars=1" : "";

  const progress = getUnlockProgress(wins);
  const featured = featuredPool();

  // Build quick picks: Modern Day always first, then the daily featured, then a couple more
  const quickPicks = useMemo(() => {
    const picks = ["modern-day"];
    if (!picks.includes(featured)) picks.push(featured);
    for (const id of QUICK_PICKS) {
      if (!picks.includes(id) && picks.length < 4) picks.push(id);
    }
    return picks;
  }, [featured]);

  // Filtered tiers for search
  const searchLower = search.toLowerCase().trim();
  const filteredTiers = useMemo(() => {
    if (!searchLower) return UNLOCK_TIERS;
    return UNLOCK_TIERS.map((tier) => ({
      ...tier,
      pools: tier.pools.filter((poolId) => {
        const info = poolDisplayInfo(poolId);
        return (
          info.name.toLowerCase().includes(searchLower) ||
          (info.description?.toLowerCase().includes(searchLower) ?? false) ||
          poolId.includes(searchLower)
        );
      }),
    })).filter((tier) => tier.pools.length > 0);
  }, [searchLower]);

  const isSearching = searchLower.length > 0;

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center gap-6 px-5 py-10">
        <PageHeading title="vs CPU" subtitle="Pick a player pool and start bidding." />

        {/* Difficulty toggle */}
        <div className="flex w-full items-center justify-between">
          <div className="flex items-center gap-1 rounded-xl border border-neutral-800 bg-neutral-900/60 p-0.5">
            {([["all", "All Players"], ["stars", "Stars Only"]] as [Difficulty, string][]).map(([val, label]) => (
              <button
                key={val}
                onClick={() => setDifficulty(val)}
                className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                  difficulty === val
                    ? "bg-amber-500 text-black"
                    : "text-neutral-400 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {/* Progress badge */}
          {user && !winsLoading && progress.nextTier && (
            <span className="text-[11px] text-neutral-500">
              {progress.winsToNext} win{progress.winsToNext !== 1 ? "s" : ""} to <span className="text-amber-400">{progress.nextTier.label}</span>
            </span>
          )}
        </div>

        {/* Quick picks — always visible */}
        {!isSearching && (
          <div className="grid w-full grid-cols-2 gap-2">
            {quickPicks.map((poolId) => (
              <PoolCard
                key={poolId}
                poolId={poolId}
                locked={false}
                winsNeeded={0}
                starsParam={starsParam}
                featured={poolId === featured}
              />
            ))}
          </div>
        )}

        {/* Browse all pools — collapsible */}
        {!isSearching && (
          <button
            onClick={() => setShowAll(!showAll)}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-neutral-800 bg-neutral-900/40 px-4 py-3 text-sm font-semibold text-neutral-400 transition hover:border-neutral-700 hover:text-neutral-300"
          >
            {showAll ? "Hide pools" : "Browse all pools"}
            <span className="text-xs">{showAll ? "▲" : "▼"}</span>
          </button>
        )}

        {/* Expanded pool browser (or search results) */}
        {(showAll || isSearching) && (
          <>
            {/* Search bar — shown inside expanded section */}
            <div className="relative w-full">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500"
              >
                <path fillRule="evenodd" d="M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM2 9a7 7 0 1112.452 4.391l3.328 3.329a.75.75 0 11-1.06 1.06l-3.329-3.328A7 7 0 012 9z" clipRule="evenodd" />
              </svg>
              <input
                type="text"
                placeholder="Search pools..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-xl border border-neutral-800 bg-neutral-900/60 py-2.5 pl-9 pr-3 text-sm text-white placeholder-neutral-500 outline-none focus:border-amber-500/50"
              />
            </div>

            {filteredTiers.map((tier) => (
              <TierSection key={tier.label} tier={tier} wins={wins} starsParam={starsParam} />
            ))}

            {isSearching && filteredTiers.length === 0 && (
              <p className="text-sm text-neutral-500">No pools match &ldquo;{search}&rdquo;</p>
            )}
          </>
        )}

        <Leaderboard />
      </main>
    </>
  );
}
