"use client";

import Link from "next/link";
import { useState } from "react";
import Coins from "@/components/ui/Coins";
import Modal from "@/components/ui/Modal";
import { PoolLabel } from "@/components/ui/TeamBadge";
import { poolSize } from "@/domain/players/pools";
import { shopHref, type ShopPool } from "@/domain/progression/shop";

/**
 * Buying a pool where you hit it (New game's pool picker): its price, your
 * balance, and Unlock. `onBought` runs once it's yours (the picker then picks it).
 */
export default function PoolBuySheet({
  pool,
  coins,
  buy,
  onBought,
  onClose,
}: {
  pool: ShopPool;
  coins: number;
  buy: (poolId: string) => Promise<string | null>;
  onBought: () => void;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const short = coins < pool.cost;

  async function unlock() {
    setBusy(true);
    setError(null);
    const err = await buy(pool.poolId);
    setBusy(false);
    if (err) setError(err);
    else onBought();
  }

  return (
    <Modal labelledBy="pool-buy-h" onClose={onClose}>
      <div className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5">
        <div>
          <h2 id="pool-buy-h" className="text-lg font-extrabold text-ink">
            <PoolLabel id={pool.poolId} name={`Unlock ${pool.name}`} />
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            {poolSize(pool.poolId)} players. Yours for every mode, for good.
          </p>
        </div>
        <p className="text-sm text-ink-body">
          Price <Coins amount={pool.cost} /> · you have <Coins amount={coins} />
        </p>
        {short && (
          <p className="text-xs text-ink-faint">
            {(pool.cost - coins).toLocaleString()} {pool.cost - coins === 1 ? "coin" : "coins"} to go: games pay coins.
          </p>
        )}
        {error && (
          <p role="alert" className="text-xs text-red-400">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void unlock()}
            disabled={busy || short}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-accent-fill px-5 font-extrabold text-neutral-950 transition hover:bg-accent-fill-bright disabled:opacity-50"
          >
            {busy ? "Unlocking…" : "Unlock"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-11 items-center rounded-xl border border-line-strong px-4 font-semibold text-ink-soft hover:border-line-loud"
          >
            Not now
          </button>
          <Link href={shopHref("pools")} className="ml-auto text-xs font-semibold text-accent hover:text-accent-soft">
            All pools in the Shop
          </Link>
        </div>
      </div>
    </Modal>
  );
}
