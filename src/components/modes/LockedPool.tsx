"use client";

import Link from "next/link";
import { useState } from "react";
import Coins from "@/components/ui/Coins";
import CenteredMessage from "@/components/ui/CenteredMessage";
import ShopLink from "@/components/shop/ShopLink";
import { poolSize } from "@/domain/players/pools";
import { poolDisplayInfo } from "@/domain/progression/poolUnlocks";
import type { PoolShopState } from "@/hooks/usePoolShop";

/**
 * A mode's page opened (from a link) in a pool the player doesn't own: games
 * are only started in pools you've unlocked and bought. Buy it here when it's
 * for sale (the page then starts), or go back and pick another.
 */
export default function LockedPool({
  poolId,
  eyebrow,
  backHref,
  pools,
  fullScreen,
}: {
  poolId: string;
  /** The mode's name. */
  eyebrow: string;
  /** New game with this mode picked. */
  backHref: string;
  pools: PoolShopState;
  fullScreen: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const name = poolDisplayInfo(poolId).name;
  const sale = pools.shop.ready.find((p) => p.poolId === poolId);
  const earn = pools.shop.earn.flatMap((g) => g.pools).find((p) => p.poolId === poolId);
  const short = sale ? pools.coins < sale.cost : false;

  async function unlock() {
    if (!sale) return;
    setError(null);
    // Once it's bought the gate sees it owned and opens the game.
    setError(await pools.buy(sale.poolId));
  }

  return (
    <CenteredMessage
      eyebrow={eyebrow}
      title={`${name} is locked`}
      fullScreen={fullScreen}
      action={
        <div className="flex w-full flex-col items-center gap-4">
          {sale && (
            <p className="text-sm text-ink-body">
              Price <Coins amount={sale.cost} /> · you have <Coins amount={pools.coins} />
            </p>
          )}
          {error && (
            <p role="alert" className="text-xs text-red-400">
              {error}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-center gap-2">
            {sale && (
              <button
                type="button"
                onClick={() => void unlock()}
                disabled={pools.buying !== null || short}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-accent-fill px-5 font-extrabold text-neutral-950 transition hover:bg-accent-fill-bright disabled:opacity-50"
              >
                {pools.buying ? "Unlocking…" : "Unlock"}
              </button>
            )}
            <Link
              href={backHref}
              className="font-button inline-flex min-h-11 items-center rounded-xl border border-line-strong px-4 font-semibold text-ink-soft hover:border-line-loud"
            >
              Pick another pool
            </Link>
          </div>
          <div className="w-full">
            <ShopLink tab="pools" label="See every pool and its price in the Shop" />
          </div>
        </div>
      }
    >
      {sale
        ? `You haven't unlocked ${name}, so you can't start a game in it. ${poolSize(poolId)} players, yours for every mode once you buy it.`
        : `You haven't unlocked ${name}, so you can't start a game in it.${
            earn?.condition ? ` ${earn.condition} to put it on sale.` : ""
          }`}
      {sale && short && (
        <span className="mt-2 block text-xs text-ink-faint">
          {(sale.cost - pools.coins).toLocaleString()} {sale.cost - pools.coins === 1 ? "coin" : "coins"} to go: games
          pay coins.
        </span>
      )}
    </CenteredMessage>
  );
}
