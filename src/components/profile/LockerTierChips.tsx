import Icon from "@/components/ui/Icon";
import type { ProfileStyle } from "@/domain/progression/cosmetics";
import {
  ownedTier,
  TIER_NAMES,
  tierItem,
  slotTiers,
  type Tier,
  type UpperTier,
} from "@/domain/progression/cosmeticTiers";
import { cosmeticPrice, slotTierPatch, tierBlurb, tierOnePrice, type WornItem } from "@/domain/progression/lockerSlots";

/** I to V: wear a tier you own, buy the next one up, the rest locked. */
export default function LockerTierChips({
  item,
  owned,
  coins,
  busy,
  onBuy,
  onWear,
}: {
  item: WornItem;
  owned: readonly string[];
  coins: number;
  busy: boolean;
  onBuy: (id: string, patch: Partial<ProfileStyle>) => void;
  onWear: (patch: Partial<ProfileStyle>) => void;
}) {
  const have = ownedTier(item.slot, item.key, owned);
  const base = tierOnePrice(item.slot, item.key);
  return (
    <div className="flex shrink-0 gap-1" role="group" aria-label={`${item.label} tiers`}>
      {slotTiers(item.slot).map((t) => {
        const chip = "rounded-md px-2 py-1 text-2xs font-bold disabled:cursor-default";
        if (t <= have) {
          const wearing = t === item.tier;
          return (
            <button
              key={t}
              className={`${chip} ${wearing ? "bg-brand-500 text-neutral-950" : "bg-neutral-800 text-neutral-200 hover:bg-neutral-700"}`}
              disabled={busy || wearing}
              aria-pressed={wearing}
              title={t === 1 ? "Tier I" : `Tier ${TIER_NAMES[t]}: ${tierBlurb(item.slot, item.key, t as UpperTier)}`}
              onClick={() => onWear(slotTierPatch(item.slot, t))}
            >
              {TIER_NAMES[t]}
            </button>
          );
        }
        const next = t === have + 1 && have > 0 && base !== null;
        if (!next) {
          return (
            <span
              key={t}
              className={`${chip} bg-neutral-900 text-neutral-600`}
              title={have === 0 ? "Own tier I first" : `Buy ${TIER_NAMES[(t - 1) as Tier]} first`}
            >
              {TIER_NAMES[t]}
            </span>
          );
        }
        const price = cosmeticPrice(tierItem(item.slot, item.key, t)) ?? 0;
        return (
          <button
            key={t}
            className={`${chip} bg-amber-500/20 text-amber-200 hover:bg-amber-500/30 disabled:opacity-40`}
            disabled={busy || coins < price}
            title={`Tier ${TIER_NAMES[t]} ${tierBlurb(item.slot, item.key, t as UpperTier)}`}
            onClick={() => onBuy(tierItem(item.slot, item.key, t), slotTierPatch(item.slot, t))}
          >
            {TIER_NAMES[t]} <Icon name="toll" /> {price.toLocaleString()}
          </button>
        );
      })}
    </div>
  );
}
