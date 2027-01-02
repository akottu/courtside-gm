"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import Icon from "@/components/ui/Icon";
import { PoolLabel } from "@/components/ui/TeamBadge";
import { useState } from "react";
import PoolPlayersSheet from "@/components/draft/PoolPlayersSheet";
import { useCoins } from "@/hooks/useCoins";
import { useWins } from "@/hooks/useWins";
import { POOL_GROUPS } from "@/domain/players/poolGroups";
import { isPoolUnlocked, POOL_CONDITIONS, poolDisplayInfo } from "@/domain/progression/poolUnlocks";
import { poolSize, searchText } from "@/domain/players/pools";
import Link from "next/link";
import Coins from "@/components/ui/Coins";
import PoolBuySheet from "@/components/shop/PoolBuySheet";
import { usePoolShop } from "@/hooks/usePoolShop";
import { shopHref, type ShopPool } from "@/domain/progression/shop";

/**
 * Pool dropdown for New game: 🎲 Random on top, then every pool you've
 * unlocked and bought, grouped like the pool browser and searchable, then the
 * pools for sale to you with their price (tap to buy one there and pick it),
 * and a link to the Shop. Pools too small for the chosen mode (or group size)
 * are left out.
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
  const [showPlayers, setShowPlayers] = useState(false);
  const { shop, coins, buy } = usePoolShop();
  const [forSale, setForSale] = useState<ShopPool | null>(null);

  const searchLower = searchText(search);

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
      <Eyebrow size="sm" className="mb-1.5 text-neutral-500">
        Player pool
      </Eyebrow>
      <button
        onClick={() => setOpen(!open)}
        className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
          open
            ? "border-brand-500 bg-brand-500/5 text-brand-300"
            : "border-neutral-800 bg-neutral-900/60 text-neutral-300 hover:border-neutral-700"
        }`}
      >
        <PoolLabel id={category} name={category === "random" ? "Random Pool" : poolDisplayInfo(category).name} />
        <span className="text-xs text-neutral-500">
          <Icon name={open ? "keyboard_arrow_up" : "keyboard_arrow_down"} />
        </span>
      </button>
      {category !== "random" && (
        <button
          type="button"
          onClick={() => setShowPlayers(true)}
          className="mt-1.5 flex min-h-8 items-center gap-1 text-xs font-semibold text-neutral-400 transition hover:text-brand-400"
        >
          <Icon name="groups" /> See the {poolSize(category)} players in {poolDisplayInfo(category).name}
        </button>
      )}
      {showPlayers && <PoolPlayersSheet poolId={category} locked={false} onClose={() => setShowPlayers(false)} />}

      {open && (
        <div className="mt-2 rounded-xl border border-neutral-800 bg-neutral-900/80 p-3">
          {/* Random Pool — full width at top */}
          {!searchLower && (
            <button
              onClick={() => pick("random")}
              className={`mb-3 flex w-full flex-col items-center rounded-xl border px-4 py-3 text-center transition ${
                category === "random"
                  ? "border-brand-500 bg-brand-500/10"
                  : "border-brand-500/30 bg-brand-500/5 hover:border-brand-500 hover:bg-brand-500/10"
              }`}
            >
              <span className="text-sm font-bold text-brand-400">
                <Icon name="casino" /> Random Pool
              </span>
              <span className="text-3xs text-neutral-500">{randomNote}</span>
            </button>
          )}

          {/* Search */}
          <input
            type="text"
            placeholder="Search pools..."
            aria-label="Search pools"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="mb-2 w-full rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-1.5 text-[16px] text-white placeholder-neutral-500 outline-none focus:border-brand-500/50"
            autoFocus
          />

          {/* Grouped pool chips */}
          {POOL_GROUPS.map((group) => {
            const available = group.pools.filter((id) => {
              if (!playableSet.has(id)) return false;
              if (minPlayers > 0 && poolSize(id) < minPlayers) return false;
              if (!searchLower) return true;
              return searchText(poolDisplayInfo(id).name).includes(searchLower) || id.includes(searchLower);
            });
            if (available.length === 0) return null;
            return (
              <div key={group.label} className="mb-2">
                <Eyebrow size="xs" className="mb-1 text-neutral-600">
                  {group.label}
                </Eyebrow>
                <div className="grid grid-cols-3 gap-1.5">
                  {available.map((id) => (
                    <button
                      key={id}
                      onClick={() => pick(id)}
                      className={`flex min-w-0 items-center justify-center rounded-lg border px-2 py-1.5 text-2xs font-semibold transition ${
                        category === id
                          ? "border-brand-500 bg-brand-500/10 text-brand-300"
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

          {/* For sale to this player: buy here and it's picked. */}
          {(() => {
            const sale = shop.ready.filter(
              (p) =>
                (minPlayers <= 0 || poolSize(p.poolId) >= minPlayers) &&
                (!searchLower || searchText(p.name).includes(searchLower) || p.poolId.includes(searchLower)),
            );
            if (sale.length === 0) return null;
            return (
              <div className="mb-2">
                <Eyebrow size="xs" className="mb-1 text-neutral-600">
                  For sale
                </Eyebrow>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {sale.map((p) => (
                    <button
                      key={p.poolId}
                      onClick={() => setForSale(p)}
                      aria-label={`${p.name}: unlock for ${p.cost} coins`}
                      className="flex min-w-0 flex-col items-center gap-0.5 rounded-lg border border-dashed border-brand-700 px-2 py-1.5 text-2xs font-semibold text-neutral-300 transition hover:border-brand-500"
                    >
                      <PoolLabel id={p.poolId} name={p.name} className="gap-1" />
                      <Coins amount={p.cost} className="text-3xs" />
                    </button>
                  ))}
                </div>
              </div>
            );
          })()}

          <Link
            href={shopHref("pools")}
            className="mt-1 flex min-h-9 items-center justify-center gap-1 text-xs font-semibold text-brand-400 hover:text-brand-300"
          >
            Every pool, and how to earn the rest, in the Shop <Icon name="chevron_right" />
          </Link>
        </div>
      )}
      {forSale && (
        <PoolBuySheet
          pool={forSale}
          coins={coins}
          buy={buy}
          onClose={() => setForSale(null)}
          onBought={() => {
            pick(forSale.poolId);
            setForSale(null);
          }}
        />
      )}
    </div>
  );
}
