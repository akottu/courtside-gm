"use client";

import Link from "next/link";
import { useState } from "react";
import Coins from "@/components/ui/Coins";
import Icon from "@/components/ui/Icon";
import { useCoins } from "@/hooks/useCoins";
import { MODE_UNLOCK_GAMES, playsWord, type ModeStatus } from "@/domain/progression/modeUnlocks";
import { MODE_HREF } from "./modeLinks";

/**
 * How to open a locked mode: progress in the mode before it (with a link to
 * go play it), which puts it on sale, then a button to buy it.
 */
export default function ModeUnlockActions({
  status,
  buy,
  compact = false,
}: {
  status: ModeStatus;
  buy: (id: string) => Promise<string | null>;
  compact?: boolean;
}) {
  const { coins } = useCoins();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const short = coins < status.cost;
  const toGo = MODE_UNLOCK_GAMES - status.progress;
  const word = (n: number) => playsWord(status.after, n);

  async function onBuy() {
    setBusy(true);
    setError(null);
    setError(await buy(status.id));
    setBusy(false);
  }

  return (
    <div className={`flex w-full flex-col gap-2 ${compact ? "" : "items-center"}`}>
      <div className="w-full">
        <p className="text-xs text-neutral-400">
          <Icon name="lock" className="mr-1 align-[-2px] text-[14px]" />
          {status.forSale
            ? `On sale: you've played ${MODE_UNLOCK_GAMES} ${status.afterName} ${word(MODE_UNLOCK_GAMES)}`
            : `Play ${MODE_UNLOCK_GAMES} ${status.afterName} ${word(MODE_UNLOCK_GAMES)} to put it on sale: ${status.progress} of ${MODE_UNLOCK_GAMES}`}
        </p>
        <div
          className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-neutral-800"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={MODE_UNLOCK_GAMES}
          aria-valuenow={status.progress}
          aria-label={`${status.afterName} ${word(2)} played toward ${status.name}`}
        >
          <div
            className="h-full rounded-full bg-brand-500"
            style={{ width: `${(status.progress / MODE_UNLOCK_GAMES) * 100}%` }}
          />
        </div>
      </div>
      <div className={`flex flex-wrap gap-2 ${compact ? "" : "justify-center"}`}>
        {status.after && MODE_HREF[status.after] && (
          <Link
            href={MODE_HREF[status.after]}
            className="font-button inline-flex min-h-9 items-center rounded-full border border-neutral-700 px-3.5 text-xs font-semibold text-neutral-200 hover:border-neutral-500"
          >
            Play {status.afterName}
          </Link>
        )}
        <button
          type="button"
          onClick={onBuy}
          disabled={busy || short || !status.forSale}
          title={
            !status.forSale
              ? `Play ${toGo} more ${status.afterName} ${word(toGo)} first`
              : short
                ? `You have ${coins.toLocaleString()} coins`
                : undefined
          }
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-brand-500/60 bg-brand-500/10 px-3.5 text-xs font-semibold text-brand-300 hover:bg-brand-500/20 disabled:opacity-50"
        >
          {busy ? "Unlocking…" : "Unlock for"} <Coins amount={status.cost} />
        </button>
      </div>
      {!status.forSale && !error && (
        <p className="text-2xs text-neutral-500">
          {toGo} more {status.afterName} {word(toGo)}, then it&rsquo;s yours for {status.cost.toLocaleString()} coins.
        </p>
      )}
      {status.forSale && short && !error && (
        <p className="text-2xs text-neutral-500">
          You have {coins.toLocaleString()} coins; {(status.cost - coins).toLocaleString()} to go.
        </p>
      )}
      {error && <p className="text-2xs text-red-400">{error}</p>}
    </div>
  );
}
