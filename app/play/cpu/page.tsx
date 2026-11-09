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
}: {
  poolId: string;
  locked: boolean;
  winsNeeded: number;
  starsParam: string;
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
      className="group flex flex-col items-center rounded-xl border border-neutral-800 bg-neutral-900/60 px-3 py-3.5 text-center transition hover:border-amber-500 hover:bg-neutral-900"
    >
      {info.emoji && <span className="text-xl">{info.emoji}</span>}
      <span className="text-sm font-bold text-white group-hover:text-amber-400">{info.name}</span>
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
      <div className="mb-3 flex items-center justify-center gap-2">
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
  const [search, setSearch] = useState("");
  const { user } = useAuth();
  const { wins, loading: winsLoading } = useWins();
  const starsParam = difficulty === "stars" ? "&stars=1" : "";

  const progress = getUnlockProgress(wins);

  // Filtered pools for search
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

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center gap-6 px-5 py-10">
        <PageHeading title="vs CPU" subtitle="Pick a player pool and start bidding." />

        {/* Progress bar */}
        {user && !winsLoading && progress.nextTier && (
          <div className="w-full rounded-xl border border-neutral-800 bg-neutral-900/60 px-4 py-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-amber-400">{progress.currentTier.label}</span>
              <span className="text-neutral-500">
                {progress.winsToNext} win{progress.winsToNext !== 1 ? "s" : ""} to unlock <span className="text-neutral-400">{progress.nextTier.label}</span>
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-neutral-800">
              <div
                className="h-full rounded-full bg-amber-500 transition-all"
                style={{
                  width: `${Math.min(100, ((wins - progress.currentTier.wins) / (progress.nextTier.wins - progress.currentTier.wins)) * 100)}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* Controls row: search + difficulty toggle */}
        <div className="flex w-full gap-2">
          <div className="relative flex-1">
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
          <div className="flex items-center gap-1 rounded-xl border border-neutral-800 bg-neutral-900/60 p-0.5">
            {([["all", "All"], ["stars", "Stars"]] as [Difficulty, string][]).map(([val, label]) => (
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
        </div>

        {/* Pool tiers */}
        {filteredTiers.map((tier) => (
          <TierSection key={tier.label} tier={tier} wins={wins} starsParam={starsParam} />
        ))}

        {searchLower && filteredTiers.length === 0 && (
          <p className="text-sm text-neutral-500">No pools match &ldquo;{search}&rdquo;</p>
        )}

        <Leaderboard />
      </main>
    </>
  );
}
