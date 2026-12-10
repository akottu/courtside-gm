"use client";

import Link from "next/link";
import Icon from "@/components/ui/Icon";
import Coins from "@/components/ui/Coins";
import { useCoins } from "@/hooks/useCoins";
import { useShopNudge } from "@/hooks/useShopNudge";
import { shopHref } from "@/domain/progression/shop";

/**
 * One line under a game's results when the player's coins cover something
 * locked: "You have 3,550 coins: enough for Simmons Pyramid and 6 more", to the
 * Shop. Nothing when nothing is in reach.
 */
export default function ShopNudge() {
  const reach = useShopNudge();
  const { coins } = useCoins();
  if (reach.length === 0) return null;
  const first = reach[0];
  const more = reach.length - 1;
  return (
    <Link
      href={shopHref(first.kind === "pool" ? "pools" : "modes")}
      className="flex min-h-11 items-center justify-between gap-3 rounded-xl border border-brand-500/30 bg-brand-500/5 px-4 py-2.5 text-sm text-neutral-200 transition hover:border-brand-500"
    >
      <span>
        You have <Coins amount={coins} />: enough to unlock <span className="font-bold text-white">{first.name}</span>
        {more > 0 && ` and ${more} more`}.
      </span>
      <span className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-brand-400">
        Shop <Icon name="chevron_right" />
      </span>
    </Link>
  );
}
