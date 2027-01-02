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
    <li className="flex flex-col gap-2 rounded-xl border border-line bg-surface px-3.5 py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <PoolLabel id={pool.poolId} name={pool.name} className="text-[15px] font-bold text-ink" />
          <p className="text-xs text-ink-faint">{poolSize(pool.poolId)} players</p>
        </div>
        <button
          type="button"
          onClick={() => setPeek(true)}
          aria-label={`Players in ${pool.name}`}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-faint transition hover:bg-panel-raised hover:text-accent"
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
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-accent-line/60 bg-accent-fill/10 px-3.5 text-xs font-semibold text-accent-soft hover:bg-accent-fill/20 disabled:opacity-50"
          >
            {busy ? "Unlocking…" : pool.cost === 0 ? "Unlock free" : "Unlock for"}{" "}
            {pool.cost > 0 && <Coins amount={pool.cost} />}
          </button>
          {short && (
            <span className="text-2xs text-ink-faint">
              {(pool.cost - coins).toLocaleString()} {pool.cost - coins === 1 ? "coin" : "coins"} to go
            </span>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-1">
          <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-ink-muted">
            <Icon name="lock" className="text-[14px]" />
            {pool.condition}
            {pool.cost > 0 && (
              <span className="text-ink-faint">
                · then <Coins amount={pool.cost} className="text-ink-muted" />
              </span>
            )}
          </p>
          {pool.progress && (
            <div
              className="h-1.5 w-full overflow-hidden rounded-full bg-panel-raised"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={pool.progress.need}
              aria-valuenow={pool.progress.have}
              aria-label={`Wins toward ${pool.name}: ${pool.progress.have} of ${pool.progress.need}`}
            >
              <div
                className="h-full rounded-full bg-accent-fill"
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
