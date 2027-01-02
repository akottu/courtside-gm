"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import { useState } from "react";
import { usePoolShop } from "@/hooks/usePoolShop";
import PoolShopRow from "./PoolShopRow";

/**
 * The Shop's Pools tab: pools for sale now (cheapest first), then the ones
 * still to earn, by group, with how close the player is. Owned pools are
 * counted, not listed (they're in the pool pickers).
 */
export default function PoolShop() {
  const { shop, coins, loading, buying, buy } = usePoolShop();
  const [error, setError] = useState<string | null>(null);
  if (loading) return <p className="py-8 text-center text-sm text-neutral-500">Loading your pools…</p>;

  async function onBuy(poolId: string) {
    setError(null);
    setError(await buy(poolId));
  }

  return (
    <section aria-labelledby="pools-h" className="flex w-full flex-col gap-5">
      <div>
        <Eyebrow as="h2" className="text-neutral-500" id="pools-h">
          Pools · {shop.owned} of {shop.total} yours
        </Eyebrow>
        <p className="mt-1 text-sm text-neutral-400">
          A pool goes on sale once you meet its goal (wins, or a win with certain players). Then it&rsquo;s yours for
          coins.
        </p>
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-400">
          {error}
        </p>
      )}

      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-extrabold text-white">For sale now · {shop.ready.length}</h3>
        {shop.ready.length === 0 ? (
          <p className="text-sm text-neutral-500">Nothing yet: win games to put pools on sale.</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {shop.ready.map((p) => (
              <PoolShopRow
                key={p.poolId}
                pool={p}
                coins={coins}
                buy={() => void onBuy(p.poolId)}
                busy={buying === p.poolId}
              />
            ))}
          </ul>
        )}
      </div>

      {shop.earn.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-extrabold text-white">Still to earn</h3>
          {shop.earn.map((g) => (
            <details key={g.group} className="group rounded-xl border border-neutral-800 bg-neutral-900/30">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-3.5 text-sm font-bold text-neutral-200">
                {g.group}
                <span className="text-xs font-semibold text-neutral-500">{g.pools.length}</span>
              </summary>
              <ul className="grid gap-2 px-2.5 pb-2.5 sm:grid-cols-2">
                {g.pools.map((p) => (
                  <PoolShopRow key={p.poolId} pool={p} coins={coins} />
                ))}
              </ul>
            </details>
          ))}
        </div>
      )}
    </section>
  );
}
