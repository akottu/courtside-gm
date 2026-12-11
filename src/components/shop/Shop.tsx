"use client";

import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Coins from "@/components/ui/Coins";
import Icon from "@/components/ui/Icon";
import { PageHeader, PageMain } from "@/components/ui";
import ModesTab from "@/components/modes/ModesTab";
import AvatarPicker from "@/components/profile/AvatarPicker";
import GmName from "@/components/play/GmName";
import { useAuth } from "@/hooks/AuthContext";
import { useCoins } from "@/hooks/useCoins";
import { isShopTab, shopHref, SHOP_TABS, type ShopTab } from "@/domain/progression/shop";
import PoolShop from "./PoolShop";

const TAB_NAMES: Record<ShopTab, string> = { style: "Style", pools: "Pools", modes: "Modes" };

/**
 * The Shop (/shop): everything coins buy, in one place. Style (your GM name,
 * pictures, name colors, rings, courts, headers), Pools (for sale now and still
 * to earn), Modes (the unlock ladder). The tab is in the address (?tab=), so a
 * lock elsewhere can link straight to the right one. Reached from the coin
 * badge and the profile's Shop tab, and leads back to the profile.
 */
export default function Shop() {
  const params = useSearchParams();
  const router = useRouter();
  const { user, profile, loading, signInWithGoogle } = useAuth();
  const { coins } = useCoins();
  const asked = params.get("tab");
  const tab: ShopTab = isShopTab(asked) ? asked : SHOP_TABS[0];

  return (
    <PageMain>
      <PageHeader
        title="Shop"
        subtitle="Spend your coins on style, pools and modes."
        back={user ? { href: "/profile", label: "Profile" } : null}
        right={
          user ? (
            <div className="flex flex-col items-end gap-1">
              <p className="text-sm text-neutral-400">
                You have <Coins amount={coins} className="text-base" />
              </p>
              {profile?.username && (
                <Link
                  href={`/u/${profile.username}`}
                  className="text-xs font-semibold text-brand-400 hover:text-brand-300"
                >
                  View my profile <Icon name="arrow_forward" />
                </Link>
              )}
            </div>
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
            {tab === "style" && (
              <div className="flex flex-col items-start gap-3 text-left">
                <GmName prompt="Your GM name is" />
                <AvatarPicker alwaysOpen />
              </div>
            )}
            {tab === "pools" && <PoolShop />}
            {tab === "modes" && <ModesTab />}
          </div>
        </>
      )}
    </PageMain>
  );
}
