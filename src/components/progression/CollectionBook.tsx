"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import { PoolLabel } from "@/components/ui/TeamBadge";
import Icon from "@/components/ui/Icon";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/hooks/AuthContext";
import { supabase } from "@/data/supabase";
import type { GameRecord, SavedRosterSlot } from "@/domain/gameRecord";
import { allPoolIds, poolName, getPoolEntries } from "@/domain/players/pools";
import type { PoolEntry } from "@/domain/types";

interface CollectionStats {
  totalCollected: number;
  totalAvailable: number;
  byPool: { poolId: string; name: string; collected: number; total: number }[];
}

function computeCollection(games: GameRecord[]): CollectionStats {
  // Collect all player IDs the user has drafted
  const collected = new Set<number>();
  for (const g of games) {
    const roster = g.user_roster as SavedRosterSlot[] | null;
    if (!roster) continue;
    for (const slot of roster) {
      if (slot?.player_id) collected.add(slot.player_id);
    }
  }

  // Count per pool
  const pools = allPoolIds();
  const byPool: CollectionStats["byPool"] = [];
  const allPlayers = new Set<number>();

  for (const pid of pools) {
    const entries = getPoolEntries(pid);
    // Deduplicate by playerId within the pool
    const uniqueIds = new Set(entries.map((e: PoolEntry) => e.playerId));
    const uniqueArr = Array.from(uniqueIds);
    const poolCollected = uniqueArr.filter((id) => collected.has(id)).length;
    uniqueArr.forEach((id) => allPlayers.add(id));
    byPool.push({
      poolId: pid,
      name: poolName(pid),
      collected: poolCollected,
      total: uniqueIds.size,
    });
  }

  // Sort by completion % descending
  byPool.sort((a, b) => b.collected / b.total - a.collected / a.total);

  return {
    totalCollected: collected.size,
    totalAvailable: allPlayers.size,
    byPool,
  };
}

export default function CollectionBook() {
  const { user } = useAuth();
  const [games, setGames] = useState<GameRecord[] | null>(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!user || !supabase) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase.from("games").select("user_roster").eq("user_id", user.id);
      if (!cancelled) setGames((data ?? []) as GameRecord[]);
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const stats = useMemo(() => (games ? computeCollection(games) : null), [games]);

  if (!user || !stats) return null;
  if (stats.totalCollected === 0) return null;

  const pct = Math.round((stats.totalCollected / stats.totalAvailable) * 100);

  return (
    <div className="w-full rounded-xl border border-neutral-800 bg-neutral-900/60 px-4 py-3">
      <button onClick={() => setExpanded(!expanded)} className="flex w-full items-center justify-between">
        <div>
          <Eyebrow size="xs" className="text-neutral-500">
            Collection
          </Eyebrow>
          <p className="mt-1 text-sm font-bold text-white">
            <span className="text-brand-400">{stats.totalCollected}</span>
            <span className="text-neutral-500">/{stats.totalAvailable} players drafted</span>
            <span className="ml-2 text-xs text-neutral-600">{pct}%</span>
          </p>
        </div>
        <span className="text-neutral-500">
          <Icon name={expanded ? "keyboard_arrow_up" : "keyboard_arrow_down"} />
        </span>
      </button>

      {/* Progress bar */}
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-neutral-800">
        <div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${pct}%` }} />
      </div>

      {expanded && (
        <div className="mt-3 space-y-1.5">
          {stats.byPool.slice(0, 15).map((pool) => {
            const poolPct = pool.total > 0 ? Math.round((pool.collected / pool.total) * 100) : 0;
            return (
              <div key={pool.poolId} className="flex items-center gap-2">
                <PoolLabel
                  id={pool.poolId}
                  name={pool.name}
                  className="w-32 shrink-0 text-2xs font-semibold text-neutral-400"
                />
                <div className="flex-1">
                  <div className="h-1 w-full overflow-hidden rounded-full bg-neutral-800">
                    <div
                      className="h-full rounded-full bg-brand-500/60 transition-all"
                      style={{ width: `${poolPct}%` }}
                    />
                  </div>
                </div>
                <span className="w-16 text-right text-3xs text-neutral-500">
                  {pool.collected}/{pool.total}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
