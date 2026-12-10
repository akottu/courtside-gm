"use client";

import { useState } from "react";
import Coins from "@/components/ui/Coins";
import Icon from "@/components/ui/Icon";
import { PoolLabel } from "@/components/ui/TeamBadge";
import { poolSize } from "@/domain/players/pools";
import type { ShopPool } from "@/domain/progression/shop";
import PoolPlayersPeek from "./PoolPlayersPeek";

/**
 * One pool in the Shop: its name and size, who's in it (ⓘ), and either the
 * price with a buy button (for sale) or what puts it on sale (still to earn).
 */
export default function PoolShopRow({
  pool,
  coins,
  buy,
  busy,
}: {
  pool: ShopPool;
  coins: number;
  /** For sale: buys it. Still to earn: absent. */
  buy?: () => void;
  busy?: boolean;
}) {
  const [peek, setPeek] = useState(false);
  const short = coins < pool.cost;
  return (
    <li className="flex flex-col gap-2 rounded-xl border border-neutral-800 bg-surface px-3.5 py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <PoolLabel id={pool.poolId} name={pool.name} className="text-[15px] font-bold text-white" />
          <p className="text-xs text-neutral-500">{poolSize(pool.poolId)} players</p>
        </div>
        <button
          type="button"
          onClick={() => setPeek(true)}
          aria-label={`Players in ${pool.name}`}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-neutral-500 transition hover:bg-neutral-800 hover:text-brand-400"
        >
          <Icon name="info" />
        </button>
      </div>
      {buy ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <button
            type="button"
            onClick={buy}
            disabled={busy || short}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-brand-500/60 bg-brand-500/10 px-3.5 text-xs font-semibold text-brand-300 hover:bg-brand-500/20 disabled:opacity-50"
          >
            {busy ? "Unlocking…" : pool.cost === 0 ? "Unlock free" : "Unlock for"}{" "}
            {pool.cost > 0 && <Coins amount={pool.cost} />}
          </button>
          {short && (
            <span className="text-2xs text-neutral-500">
              {(pool.cost - coins).toLocaleString()} {pool.cost - coins === 1 ? "coin" : "coins"} to go
            </span>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-1">
          <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-neutral-400">
            <Icon name="lock" className="text-[14px]" />
            {pool.condition}
            {pool.cost > 0 && (
              <span className="text-neutral-500">
                · then <Coins amount={pool.cost} className="text-neutral-400" />
              </span>
            )}
          </p>
          {pool.progress && (
            <div
              className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-800"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={pool.progress.need}
              aria-valuenow={pool.progress.have}
              aria-label={`Wins toward ${pool.name}: ${pool.progress.have} of ${pool.progress.need}`}
            >
              <div
                className="h-full rounded-full bg-brand-500"
                style={{ width: `${(pool.progress.have / pool.progress.need) * 100}%` }}
              />
            </div>
          )}
        </div>
      )}
      {peek && <PoolPlayersPeek poolId={pool.poolId} locked={!buy} onClose={() => setPeek(false)} />}
    </li>
  );
}
