import Avatar from "@/components/ui/Avatar";
import Icon from "@/components/ui/Icon";
import { buildStyle, nameStyle, type ProfileStyle } from "@/domain/progression/cosmetics";
import {
  ownedTier,
  PREMIUM_SETS,
  TIER_NAMES,
  tierCost,
  tierItem,
  type Tier,
} from "@/domain/progression/premiumCosmetics";
import { slotTiers, TIER_BLURBS, type UpperTier } from "@/domain/progression/cosmeticTiers";

/** A set's tiers: I to V. */
const SET_TIERS = slotTiers("ring");
const TOP = SET_TIERS[SET_TIERS.length - 1];

/** A ring or name color at a tier, as a style patch. */
export function tierPatch(type: "ring" | "color", key: string, tier: Tier): Partial<ProfileStyle> {
  const t = tier === 1 ? undefined : tier;
  return type === "ring" ? { ring: key, ringTier: t } : { color: key, colorTier: t };
}

/**
 * The premium rings or name colors in the locker: each set bought at tier I
 * and upgraded through V (TIER_BLURBS), shown at the next tier you'd get.
 */
export default function PremiumTierShop({
  type,
  displayName,
  style,
  owned,
  coins,
  busy,
  onBuy,
  onWear,
}: {
  type: "ring" | "color";
  displayName: string | null;
  style: ProfileStyle;
  owned: string[];
  coins: number;
  busy: boolean;
  onBuy: (item: string, patch: Partial<ProfileStyle>) => void;
  onWear: (patch: Partial<ProfileStyle>) => void;
}) {
  const [first, ...upgrades] = SET_TIERS.map(tierCost);
  return (
    <div className="mt-3 rounded-xl border border-amber-500/25 bg-amber-500/5 p-3">
      <p className="text-2xs font-bold uppercase tracking-widest text-amber-300">Premium</p>
      <p className="mt-0.5 text-2xs text-neutral-500">
        No achievement needed. Tier I {first.toLocaleString()}
        {upgrades.map((price, i) => {
          const t = SET_TIERS[i + 1] as UpperTier;
          return `, ${TIER_NAMES[t]} ${TIER_BLURBS[type][t]} (${price.toLocaleString()} more)`;
        })}
        .
      </p>
      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {Object.entries(PREMIUM_SETS).map(([key, set]) => {
          const have = ownedTier(type, key, owned);
          const shown = (have === TOP ? TOP : have + 1) as Tier;
          const wornTier = type === "ring" ? (style.ringTier ?? 1) : (style.colorTier ?? 1);
          const worn = (type === "ring" ? style.ring : style.color) === key && wornTier === have;
          const next = have < TOP ? ((have + 1) as Tier) : null;
          const price = next ? tierCost(next) : 0;
          const patch = tierPatch(type, key, shown);
          return (
            <div key={key} className="flex items-center gap-3 rounded-lg bg-neutral-950/60 px-3 py-2">
              {type === "ring" ? (
                <Avatar name={displayName} url={buildStyle({ ...style, ...patch })} size={44} />
              ) : (
                <span className="min-w-0 max-w-[45%] truncate text-sm font-bold" style={nameStyle(key, shown)}>
                  {displayName}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-white">
                  {set.label}{" "}
                  <span className="font-mono text-2xs text-neutral-500">
                    {SET_TIERS.map((t) => (t <= have ? TIER_NAMES[t] : "·")).join(" ")}
                  </span>
                </p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {have > 0 && (
                    <button
                      className="rounded-md bg-neutral-800 px-2 py-0.5 text-2xs font-semibold text-neutral-200 disabled:opacity-50"
                      disabled={busy || worn}
                      onClick={() => onWear(tierPatch(type, key, have as Tier))}
                    >
                      {worn ? "Wearing" : `Wear ${TIER_NAMES[have as Tier]}`}
                    </button>
                  )}
                  {next && (
                    <button
                      className="rounded-md bg-amber-500/20 px-2 py-0.5 text-2xs font-semibold text-amber-200 disabled:opacity-40"
                      disabled={busy || coins < price}
                      onClick={() => onBuy(tierItem(type, key, next), tierPatch(type, key, next))}
                    >
                      {next === 1 ? "Buy" : "Upgrade to"} {TIER_NAMES[next]} · <Icon name="toll" />{" "}
                      {price.toLocaleString()}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
