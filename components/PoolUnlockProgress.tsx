"use client";

import { UNLOCK_TIERS, poolDisplayInfo, getUnlockProgress } from "@/lib/poolUnlocks";

function LockIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className={className ?? "h-4 w-4"}>
      <path fillRule="evenodd" d="M10 1a4.5 4.5 0 00-4.5 4.5V9H5a2 2 0 00-2 2v6a2 2 0 002 2h10a2 2 0 002-2v-6a2 2 0 00-2-2h-.5V5.5A4.5 4.5 0 0010 1zm3 8V5.5a3 3 0 10-6 0V9h6z" clipRule="evenodd" />
    </svg>
  );
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className={className ?? "h-4 w-4"}>
      <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" />
    </svg>
  );
}

export default function PoolUnlockProgress({ wins }: { wins: number }) {
  const progress = getUnlockProgress(wins);

  return (
    <div className="w-full">
      <h2 className="mb-3 text-xs font-bold uppercase tracking-widest text-neutral-500">Pool Unlocks</h2>
      <div className="flex flex-col gap-3">
        {UNLOCK_TIERS.map((tier) => {
          const unlocked = wins >= tier.wins;
          const isCurrent = tier === progress.currentTier && progress.nextTier !== null;

          return (
            <div
              key={tier.label}
              className={`rounded-xl border px-4 py-3 ${
                unlocked
                  ? "border-amber-500/30 bg-amber-500/5"
                  : "border-neutral-800 bg-neutral-900/30 opacity-60"
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {unlocked ? (
                    <CheckIcon className="h-4 w-4 text-green-400" />
                  ) : (
                    <LockIcon className="h-4 w-4 text-neutral-500" />
                  )}
                  <span className={`text-sm font-bold ${unlocked ? "text-amber-400" : "text-neutral-500"}`}>
                    {tier.label}
                  </span>
                </div>
                <span className="text-[11px] text-neutral-500">
                  {unlocked ? "Unlocked" : `${tier.wins} win${tier.wins !== 1 ? "s" : ""}`}
                </span>
              </div>

              {/* Pool chips */}
              <div className="mt-2 flex flex-wrap gap-1">
                {tier.pools.map((poolId) => {
                  const info = poolDisplayInfo(poolId);
                  return (
                    <span
                      key={poolId}
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        unlocked
                          ? "bg-amber-500/10 text-amber-300"
                          : "bg-neutral-800 text-neutral-600"
                      }`}
                    >
                      {info.emoji && <span className={unlocked ? "" : "grayscale"}>{info.emoji}</span>}
                      {info.name}
                    </span>
                  );
                })}
              </div>

              {/* Progress bar for current tier */}
              {isCurrent && progress.nextTier && (
                <div className="mt-2">
                  <div className="h-1 w-full overflow-hidden rounded-full bg-neutral-800">
                    <div
                      className="h-full rounded-full bg-amber-500 transition-all"
                      style={{
                        width: `${Math.min(100, ((wins - tier.wins) / (progress.nextTier.wins - tier.wins)) * 100)}%`,
                      }}
                    />
                  </div>
                  <p className="mt-1 text-[10px] text-neutral-500">
                    {progress.winsToNext} more win{progress.winsToNext !== 1 ? "s" : ""} to {progress.nextTier.label}
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
