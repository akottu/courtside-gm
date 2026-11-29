"use client";

import Icon from "@/components/ui/Icon";
import { PoolLabel } from "@/components/ui/TeamBadge";
import { useState } from "react";
import { useCoins } from "@/hooks/useCoins";
import { useWins } from "@/hooks/useWins";
import { POOL_GROUPS } from "@/domain/players/poolGroups";
import { isPoolUnlocked, POOL_CONDITIONS, poolDisplayInfo } from "@/domain/progression/poolUnlocks";
import { poolSize } from "@/domain/players/pools";

/**
 * Pool dropdown for Custom Game: 🎲 Random on top, then every pool you've
 * unlocked and bought, grouped like the pool browser and searchable. Pools
 * too small for the chosen mode (or group size) are left out.
 */
export default function PoolPicker({
  category,
  setCategory,
  minPlayers = 0,
  randomNote = "Random pool from your unlocked collection, big enough for this mode",
}: {
  category: string;
  setCategory: (c: string) => void;
  /** Hide pools with fewer players than this (the mode's pool size, or a group's). */
  minPlayers?: number;
  /** What Random means here (Gauntlet: a different pool every round). */
  randomNote?: string;
}) {
  const { wins } = useWins();
  const { purchasedPools, unlockedPools } = useCoins();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const searchLower = search.toLowerCase().trim();

  // Build list of playable pools
  const playable = POOL_CONDITIONS.filter((c) => isPoolUnlocked(c.poolId, wins, purchasedPools, unlockedPools)).map(
    (c) => c.poolId,
  );
  const playableSet = new Set(playable);

  function pick(id: string) {
    setCategory(id);
    setOpen(false);
    setSearch("");
  }

  return (
    <div>
      <p className="mb-1.5 text-[11px] font-bold uppercase tracking-widest text-neutral-500">Player pool</p>
      <button
        onClick={() => setOpen(!open)}
        className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
          open
            ? "border-amber-500 bg-amber-500/5 text-amber-300"
            : "border-neutral-800 bg-neutral-900/60 text-neutral-300 hover:border-neutral-700"
        }`}
      >
        <PoolLabel id={category} name={category === "random" ? "Random Pool" : poolDisplayInfo(category).name} />
        <span className="text-xs text-neutral-500">
          <Icon name={open ? "keyboard_arrow_up" : "keyboard_arrow_down"} />
        </span>
      </button>

      {open && (
        <div className="mt-2 rounded-xl border border-neutral-800 bg-neutral-900/80 p-3">
          {/* Random Pool — full width at top */}
          {!searchLower && (
            <button
              onClick={() => pick("random")}
              className={`mb-3 flex w-full flex-col items-center rounded-xl border px-4 py-3 text-center transition ${
                category === "random"
                  ? "border-amber-500 bg-amber-500/10"
                  : "border-amber-500/30 bg-amber-500/5 hover:border-amber-500 hover:bg-amber-500/10"
              }`}
            >
              <span className="text-sm font-bold text-amber-400">
                <Icon name="casino" /> Random Pool
              </span>
              <span className="text-[10px] text-neutral-500">{randomNote}</span>
            </button>
          )}

          {/* Search */}
          <input
            type="text"
            placeholder="Search pools..."
            aria-label="Search pools"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="mb-2 w-full rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-1.5 text-[16px] text-white placeholder-neutral-500 outline-none focus:border-amber-500/50"
            autoFocus
          />

          {/* Grouped pool chips */}
          {POOL_GROUPS.map((group) => {
            const available = group.pools.filter((id) => {
              if (!playableSet.has(id)) return false;
              if (minPlayers > 0 && poolSize(id) < minPlayers) return false;
              if (!searchLower) return true;
              return poolDisplayInfo(id).name.toLowerCase().includes(searchLower) || id.includes(searchLower);
            });
            if (available.length === 0) return null;
            return (
              <div key={group.label} className="mb-2">
                <p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-neutral-600">{group.label}</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {available.map((id) => (
                    <button
                      key={id}
                      onClick={() => pick(id)}
                      className={`flex min-w-0 items-center justify-center rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition ${
                        category === id
                          ? "border-amber-500 bg-amber-500/10 text-amber-300"
                          : "border-neutral-700 text-neutral-400 hover:text-neutral-200"
                      }`}
                    >
                      <PoolLabel id={id} name={poolDisplayInfo(id).name} className="gap-1" />
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
