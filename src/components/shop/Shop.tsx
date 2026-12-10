"use client";

import { useRouter, useSearchParams } from "next/navigation";
import Coins from "@/components/ui/Coins";
import { PageHeader, PageMain } from "@/components/ui";
import ModesTab from "@/components/modes/ModesTab";
import AvatarPicker from "@/components/profile/AvatarPicker";
import { useAuth } from "@/hooks/AuthContext";
import { useCoins } from "@/hooks/useCoins";
import { isShopTab, shopHref, SHOP_TABS, type ShopTab } from "@/domain/progression/shop";
import PoolShop from "./PoolShop";

const TAB_NAMES: Record<ShopTab, string> = { modes: "Modes", pools: "Pools", style: "Style" };

/**
 * The Shop (/shop): everything coins buy, in one place. Modes (the unlock
 * ladder), Pools (for sale now and still to earn), Style (pictures, name
 * colors, courts, headers). The tab is in the address (?tab=), so a lock
 * elsewhere can link straight to the right one.
 */
export default function Shop() {
  const params = useSearchParams();
  const router = useRouter();
  const { user, loading, signInWithGoogle } = useAuth();
  const { coins } = useCoins();
  const asked = params.get("tab");
  const tab: ShopTab = isShopTab(asked) ? asked : "modes";

  return (
    <PageMain>
      <PageHeader
        title="Shop"
        subtitle="Spend your coins on modes, pools and style."
        right={
          user ? (
            <p className="text-sm text-neutral-400">
              You have <Coins amount={coins} className="text-base" />
            </p>
          ) : undefined
        }
      />
      {loading ? null : !user ? (
        <div className="flex flex-col items-start gap-3 rounded-2xl border border-neutral-800 bg-surface p-5">
          <p className="text-sm text-neutral-300">Sign in to earn coins and spend them here.</p>
          <button
            onClick={() => void signInWithGoogle()}
            className="rounded-xl bg-brand-500 px-5 py-2.5 font-bold text-black transition hover:bg-brand-400"
          >
            Sign in with Google
          </button>
        </div>
      ) : (
        <>
          <div role="tablist" aria-label="Shop" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            {SHOP_TABS.map((t) => (
              <button
                key={t}
                role="tab"
                aria-selected={tab === t}
                onClick={() => router.replace(shopHref(t), { scroll: false })}
                className={`min-h-10 shrink-0 rounded-full border px-4 text-sm font-semibold transition ${
                  tab === t
                    ? "border-brand-500 bg-brand-selected text-brand-400"
                    : "border-neutral-800 text-neutral-300 hover:border-neutral-600"
                }`}
              >
                {TAB_NAMES[t]}
              </button>
            ))}
          </div>
          <div role="tabpanel" aria-label={TAB_NAMES[tab]}>
            {tab === "modes" && <ModesTab />}
            {tab === "pools" && <PoolShop />}
            {tab === "style" && <AvatarPicker alwaysOpen />}
          </div>
        </>
      )}
    </PageMain>
  );
}
