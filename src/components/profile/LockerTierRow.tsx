import Icon from "@/components/ui/Icon";
import { TIER_NAMES, type Tier } from "@/domain/progression/cosmeticTiers";

/** What a tier row offers: wear it (owned), buy it (the next one up), or nothing yet (a tier further up). */
export type TierRowState = "wearing" | "owned" | "next" | "later";

/**
 * One tier of a worn item in the locker's upgrades (LockerUpgrades): its numeral and what it adds, then what you can
 * do with it. Tapping the row tries it on in the showcase, owned or not.
 */
export default function LockerTierRow({
  tier,
  blurb,
  state,
  price,
  affordable,
  previewing,
  busy,
  onPreview,
  onWear,
  onBuy,
}: {
  tier: Tier;
  blurb: string;
  state: TierRowState;
  /** Its own price (null for a tier with none). */
  price: number | null;
  affordable: boolean;
  previewing: boolean;
  busy: boolean;
  onPreview: () => void;
  onWear: () => void;
  onBuy: () => void;
}) {
  const action = "shrink-0 rounded-md px-2.5 py-1 text-2xs font-bold disabled:cursor-default";
  return (
    <li
      className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 ${previewing ? "border-brand-500/70 bg-brand-500/10" : "border-transparent"}`}
    >
      <button
        type="button"
        onClick={onPreview}
        aria-pressed={previewing}
        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
        aria-label={`Try on tier ${TIER_NAMES[tier]}`}
      >
        <span
          className={`flex h-7 w-8 shrink-0 items-center justify-center rounded-md text-2xs font-black ${state === "wearing" ? "bg-brand-500 text-neutral-950" : state === "owned" ? "bg-neutral-800 text-neutral-100" : "bg-neutral-900 text-neutral-500"}`}
        >
          {TIER_NAMES[tier]}
        </span>
        <span className="min-w-0 flex-1">
          <span className={`block truncate text-xs ${state === "later" ? "text-neutral-500" : "text-neutral-200"}`}>
            {blurb}
          </span>
          {previewing && <span className="block text-3xs font-semibold text-brand-300">Trying it on</span>}
        </span>
        <Icon name="visibility" className={`text-sm ${previewing ? "text-brand-300" : "text-neutral-600"}`} />
      </button>
      {state === "wearing" && (
        <span className={`${action} flex items-center gap-1 bg-brand-500/15 text-brand-300`}>
          <Icon name="check" /> Wearing
        </span>
      )}
      {state === "owned" && (
        <button
          type="button"
          className={`${action} bg-neutral-800 text-neutral-100 hover:bg-neutral-700`}
          disabled={busy}
          onClick={onWear}
          aria-label={`Wear tier ${TIER_NAMES[tier]}`}
        >
          Wear
        </button>
      )}
      {state === "next" && price !== null && (
        <button
          type="button"
          className={`${action} bg-amber-500/20 text-amber-200 hover:bg-amber-500/30 disabled:opacity-40`}
          disabled={busy || !affordable}
          onClick={onBuy}
          aria-label={`Buy tier ${TIER_NAMES[tier]} for ${price.toLocaleString()} coins`}
          title={affordable ? undefined : "Not enough coins"}
        >
          <Icon name="toll" /> {price.toLocaleString()}
        </button>
      )}
      {state === "later" && price !== null && (
        <span
          className={`${action} flex items-center gap-1 bg-neutral-900 text-neutral-600`}
          title={`Buy ${TIER_NAMES[(tier - 1) as Tier]} first`}
        >
          <Icon name="lock" /> {price.toLocaleString()}
        </span>
      )}
    </li>
  );
}
