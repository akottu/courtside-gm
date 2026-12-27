import { useState } from "react";
import Icon from "@/components/ui/Icon";
import type { ProfileStyle } from "@/domain/progression/cosmetics";
import {
  ownedTier,
  SLOT_LABELS,
  SLOTS,
  slotTiers,
  TIER_NAMES,
  tierItem,
  type Slot,
  type Tier,
  type UpperTier,
} from "@/domain/progression/cosmeticTiers";
import { cosmeticPrice, slotTierPatch, tierBlurb, wornItems } from "@/domain/progression/lockerSlots";
import LockerPreview from "./LockerPreview";
import LockerTierRow, { type TierRowState } from "./LockerTierRow";

/** What tier I is, for each slot (the tiers above say what they add: tierBlurb). */
const TIER_ONE: Record<Slot, string> = {
  jersey: "the jersey",
  color: "the color",
  ring: "the ring",
  header: "the banner",
  court: "home floor",
};
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** A tier being tried on in the showcase. */
export interface TierPeek {
  slot: Slot;
  tier: Tier;
}

/**
 * The locker's upgrades, folded away until opened: for each slot (jersey, name, ring, banner, court), what's worn
 * and its five tiers, each with what it adds and what it costs. Wear a tier you own, buy the next one up, and tap any
 * tier to try it on in the showcase above, owned or not (`peek`).
 */
export default function LockerUpgrades({
  displayName,
  style,
  owned,
  coins,
  busy,
  peek,
  onPeek,
  onPick,
  onBuy,
  onWear,
}: {
  displayName: string | null;
  style: ProfileStyle;
  owned: readonly string[];
  coins: number;
  busy: boolean;
  peek: TierPeek | null;
  onPeek: (peek: TierPeek | null) => void;
  /** Open a slot's tab to choose something else to wear. */
  onPick: (slot: Slot) => void;
  onBuy: (item: string, patch: Partial<ProfileStyle>) => void;
  onWear: (patch: Partial<ProfileStyle>) => void;
}) {
  const [open, setOpen] = useState(false);
  const [slot, setSlot] = useState<Slot>("jersey");
  const worn = wornItems(style);
  const item = worn[slot];
  const have = item && !item.default ? ownedTier(slot, item.key, owned) : 0;
  const toggle = () => {
    if (open) onPeek(null);
    setOpen(!open);
  };
  const pickSlot = (s: Slot) => {
    setSlot(s);
    onPeek(null);
  };
  return (
    <section className="mt-2 rounded-xl border border-neutral-800 bg-neutral-950/60">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className="flex w-full items-center justify-between px-3 py-2.5 text-left"
      >
        <span className="text-xs font-bold text-neutral-200">Upgrades</span>
        <span className="flex items-center gap-2 text-2xs text-neutral-500">
          {SLOTS.map((s) => {
            const w = worn[s];
            return (
              <span key={s} title={SLOT_LABELS[s]}>
                {w && !w.default ? TIER_NAMES[w.tier] : "·"}
              </span>
            );
          })}
          <Icon name={open ? "keyboard_arrow_up" : "keyboard_arrow_down"} className="text-base" />
        </span>
      </button>
      {open && (
        <div className="border-t border-neutral-800 px-2 pb-2 pt-2">
          <div className="grid grid-cols-5 gap-1" role="tablist" aria-label="Slots">
            {SLOTS.map((s) => (
              <button
                key={s}
                type="button"
                role="tab"
                aria-selected={slot === s}
                onClick={() => pickSlot(s)}
                className={`rounded-lg px-1 py-1.5 text-center text-2xs font-semibold ${slot === s ? "bg-neutral-800 text-white" : "text-neutral-500 hover:text-neutral-300"}`}
              >
                {SLOT_LABELS[s]}
              </button>
            ))}
          </div>
          <div className="mt-2 flex items-center gap-3 px-1">
            <span className="flex h-10 w-14 shrink-0 items-center justify-center">
              {item && <LockerPreview item={item} style={style} displayName={displayName} />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-semibold text-neutral-100">
                {item ? item.label : "Nothing on"}
              </span>
              <span className="block text-3xs text-neutral-500">
                {!item
                  ? `Pick a ${SLOT_LABELS[slot].toLowerCase()} first.`
                  : item.default
                    ? "Your practice kit's: it has no tiers."
                    : `Tier ${TIER_NAMES[have as Tier]} of V owned`}
              </span>
            </span>
            <button
              type="button"
              onClick={() => onPick(slot)}
              className="shrink-0 rounded-md border border-neutral-700 px-2.5 py-1 text-2xs font-semibold text-neutral-300 hover:border-neutral-500"
            >
              Change
            </button>
          </div>
          {item && !item.default && (
            <ul className="mt-2 flex flex-col gap-0.5" aria-label={`${item.label} tiers`}>
              {slotTiers(slot).map((t) => {
                const state: TierRowState =
                  t === item.tier ? "wearing" : t <= have ? "owned" : t === have + 1 ? "next" : "later";
                const price = cosmeticPrice(tierItem(slot, item.key, t));
                const previewing = peek?.slot === slot && peek.tier === t;
                return (
                  <LockerTierRow
                    key={t}
                    tier={t}
                    blurb={cap(t === 1 ? TIER_ONE[slot] : tierBlurb(slot, item.key, t as UpperTier) || "—")}
                    state={state}
                    price={price}
                    affordable={price !== null && coins >= price}
                    previewing={previewing}
                    busy={busy}
                    onPreview={() => onPeek(previewing ? null : { slot, tier: t })}
                    onWear={() => {
                      onPeek(null);
                      onWear(slotTierPatch(slot, t));
                    }}
                    onBuy={() => {
                      onPeek(null);
                      onBuy(tierItem(slot, item.key, t), slotTierPatch(slot, t));
                    }}
                  />
                );
              })}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
