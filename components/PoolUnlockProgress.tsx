"use client";

import { useState } from "react";
import { POOL_CONDITIONS, poolDisplayInfo, isPoolTierUnlocked, type PoolUnlockCondition } from "@/lib/poolUnlocks";
import { useWins } from "@/lib/useWins";
import { useCoins } from "@/lib/useCoins";
import { supabase } from "@/lib/supabase";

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

/** Ordered pool IDs per section — controls display order exactly. */
const DISPLAY_GROUPS: { label: string; poolIds: string[] }[] = [
  { label: "Starter", poolIds: ["modern-day", "fan-favorites", "highlight-reel", "clutch", "trash-talkers", "athletic-freaks"] },
  { label: "Accolades", poolIds: ["all-stars", "hall-of-fame", "nba-75", "team-usa", "international", "retired-jerseys"] },
  { label: "Awards", poolIds: ["mvps", "all-nba", "all-defense", "roty", "dpoy", "scoring-champs"] },
  { label: "Rings", poolIds: ["champions", "no-rings", "dynasty", "three-peat", "finals-mvps", "six-plus-rings"] },
  { label: "By Era", poolIds: ["2020s-stars", "2010s-stars", "2000s-stars", "1990s-stars", "1980s-stars", "1970s-stars", "1960s-stars", "pre-merger", "jordan-era", "spacing-era", "showtime-era", "physical-era"] },
  { label: "Team Legends", poolIds: ["lakers-legends", "celtics-legends", "bulls-legends", "warriors-legends", "knicks-legends", "heat-legends", "sixers-legends", "rockets-legends", "suns-legends", "mavs-legends", "spurs-legends", "bucks-legends"] },
  { label: "Positions", poolIds: ["pg-only", "sg-only", "sf-only", "pf-only", "c-only", "sixth-men", "guards-only", "wings", "big-men", "sharpshooters", "defenders", "versatile"] },

  { label: "Career Paths", poolIds: ["journeymen", "one-team", "second-rounders", "undrafted", "number-one-picks", "second-act"] },
  { label: "Jersey Numbers", poolIds: ["jersey-0", "jersey-1", "jersey-3", "jersey-5", "jersey-7", "jersey-11", "jersey-13", "jersey-21", "jersey-23", "jersey-24", "jersey-33", "jersey-34"] },
  { label: "Analyst Lists", poolIds: ["nick-wright-50", "simmons-pyramid", "espn-100", "ringer-top-40", "backpicks-goat", "hoopshype-25", "slam-75", "cbs-50", "athletic-75", "br-50", "fox-50", "statmuse-40"] },
  { label: "Ultimate", poolIds: ["fifty-forty-ninety", "two-way", "floor-raisers", "goat-debate", "all-decades", "legends"] },
];

/** Map poolId → condition for quick lookup. */
const CONDITIONS_BY_ID = new Map(POOL_CONDITIONS.map((c) => [c.poolId, c]));

export default function PoolUnlockProgress() {
  const { wins } = useWins();
  const { coins, unlockedPools, purchasedPools, refresh } = useCoins();
  const [buying, setBuying] = useState(false);

  async function handlePurchase(poolId: string, cost: number) {
    if (!supabase || buying) return;
    setBuying(true);
    const { data } = await supabase.rpc("purchase_pool", { pool_id: poolId, cost });
    if (data) refresh();
    setBuying(false);
  }

  return (
    <div className="w-full">
      <h2 className="mb-3 text-xs font-bold uppercase tracking-widest text-neutral-500">Pool Unlocks</h2>
      <div className="flex flex-col gap-3">
        {DISPLAY_GROUPS.map((group) => {
          const conditions = group.poolIds.map((id) => CONDITIONS_BY_ID.get(id)).filter(Boolean) as PoolUnlockCondition[];
          if (conditions.length === 0) return null;
          const purchasedCount = conditions.filter((c) => {
            const unlocked = isPoolTierUnlocked(c.poolId, wins, unlockedPools);
            return unlocked && (c.cost === 0 || purchasedPools.includes(c.poolId));
          }).length;
          const allPurchased = purchasedCount === conditions.length;

          return (
            <div
              key={group.label}
              className={`rounded-xl border px-4 py-3 ${
                allPurchased
                  ? "border-amber-500/30 bg-amber-500/5"
                  : "border-neutral-800 bg-neutral-900/30"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`text-sm font-bold ${allPurchased ? "text-amber-400" : "text-neutral-400"}`}>
                  {group.label}
                </span>
                <span className="text-[11px] text-neutral-500">
                  {purchasedCount}/{conditions.length}
                </span>
              </div>

              <div className="mt-2 grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                {conditions.map((cond) => {
                  const unlocked = isPoolTierUnlocked(cond.poolId, wins, unlockedPools);
                  const purchased = cond.cost === 0 || purchasedPools.includes(cond.poolId);
                  const canAfford = coins >= cond.cost;
                  const info = poolDisplayInfo(cond.poolId);

                  // Purchased — green check
                  if (unlocked && purchased) {
                    return (
                      <span
                        key={cond.poolId}
                        className="flex items-center justify-center gap-1 rounded-lg bg-emerald-500/10 px-1.5 py-1.5 text-[10px] font-semibold text-emerald-400 text-center truncate"
                      >
                        <CheckIcon className="h-3 w-3 shrink-0" />
                        <span className="truncate">{info.name}</span>
                      </span>
                    );
                  }

                  // Unlocked, not purchased — buy button
                  if (unlocked && !purchased) {
                    return (
                      <button
                        key={cond.poolId}
                        onClick={() => canAfford && handlePurchase(cond.poolId, cond.cost)}
                        disabled={buying || !canAfford}
                        title={canAfford ? `Buy for ${cond.cost} coins` : `Need ${cond.cost} coins (you have ${coins})`}
                        className={`flex items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-[10px] font-semibold transition text-center truncate ${
                          canAfford
                            ? "bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 cursor-pointer"
                            : "bg-amber-500/5 text-amber-400/50 cursor-not-allowed"
                        }`}
                      >
                        🪙 {cond.cost}
                        <span className="truncate">{info.name}</span>
                      </button>
                    );
                  }

                  // Locked — show condition
                  return (
                    <span
                      key={cond.poolId}
                      title={cond.description}
                      className="flex items-center justify-center gap-1 rounded-lg bg-neutral-800 px-1.5 py-1.5 text-[10px] font-semibold text-neutral-600 text-center truncate"
                    >
                      <LockIcon className="h-2.5 w-2.5 shrink-0" />
                      <span className="truncate">{info.name}</span>
                    </span>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
