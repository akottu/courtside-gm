"use client";

import { postAsUser } from "@/data/getAccessToken";
import { PoolMark } from "@/components/ui/TeamBadge";
import Icon from "@/components/ui/Icon";
import { useState } from "react";
import {
  POOL_CONDITIONS,
  poolDisplayInfo,
  isPoolTierUnlocked,
  type PoolUnlockCondition,
} from "@/domain/progression/poolUnlocks";
import { useWins } from "@/hooks/useWins";
import { useCoins } from "@/hooks/useCoins";
import { supabase } from "@/data/supabase";
import { POOL_GROUPS } from "@/domain/players/poolGroups";

function LockIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className={className ?? "h-4 w-4"}>
      <path
        fillRule="evenodd"
        d="M10 1a4.5 4.5 0 00-4.5 4.5V9H5a2 2 0 00-2 2v6a2 2 0 002 2h10a2 2 0 002-2v-6a2 2 0 00-2-2h-.5V5.5A4.5 4.5 0 0010 1zm3 8V5.5a3 3 0 10-6 0V9h6z"
        clipRule="evenodd"
      />
    </svg>
  );
}

/** Same groups and order as the vs CPU pool browser. */
const DISPLAY_GROUPS = POOL_GROUPS.map((g) => ({ label: g.label, poolIds: g.pools }));

/** Map poolId → condition for quick lookup. */
const CONDITIONS_BY_ID = new Map(POOL_CONDITIONS.map((c) => [c.poolId, c]));

export default function PoolUnlockProgress() {
  const { wins } = useWins();
  const { coins, unlockedPools, purchasedPools, refresh } = useCoins();
  const [buying, setBuying] = useState(false);

  async function handlePurchase(poolId: string) {
    if (!supabase || buying) return;
    setBuying(true);
    const res = await postAsUser("/api/purchase", { kind: "pool", id: poolId });
    if (res.ok) refresh();
    setBuying(false);
  }

  return (
    <div className="w-full">
      <h2 className="mb-3 text-xs font-bold uppercase tracking-widest text-neutral-500">Pool Unlocks</h2>
      <div className="flex flex-col gap-3">
        {DISPLAY_GROUPS.map((group) => {
          const conditions = group.poolIds
            .map((id) => CONDITIONS_BY_ID.get(id))
            .filter(Boolean) as PoolUnlockCondition[];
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
                allPurchased ? "border-amber-500/30 bg-amber-500/5" : "border-neutral-800 bg-neutral-900/30"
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
                        <PoolMark id={cond.poolId} className="shrink-0" />
                        <span className="truncate">{info.name}</span>
                      </span>
                    );
                  }

                  // Unlocked, not purchased — buy button
                  if (unlocked && !purchased) {
                    return (
                      <button
                        key={cond.poolId}
                        onClick={() => canAfford && handlePurchase(cond.poolId)}
                        disabled={buying || !canAfford}
                        title={canAfford ? `Buy for ${cond.cost} coins` : `Need ${cond.cost} coins (you have ${coins})`}
                        className={`flex items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-[10px] font-semibold transition text-center truncate ${
                          canAfford
                            ? "bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 cursor-pointer"
                            : "bg-amber-500/5 text-amber-400/50 cursor-not-allowed"
                        }`}
                      >
                        <Icon name="toll" /> {cond.cost}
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
