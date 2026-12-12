import Icon from "@/components/ui/Icon";
import type { ProfileStyle } from "@/domain/progression/cosmetics";
import { SLOT_LABELS, SLOTS, type Slot } from "@/domain/progression/cosmeticTiers";
import { wornItems } from "@/domain/progression/lockerSlots";
import LockerPreview from "./LockerPreview";
import LockerTierChips from "./LockerTierChips";

/**
 * The top of the locker: the five things you wear (jersey, name, ring,
 * court, header), each at its tier. Pick a tier you own to wear it, or buy
 * the next one up; tap an empty slot to go pick something.
 */
export default function LockerSlots({
  displayName,
  style,
  owned,
  coins,
  busy,
  onPick,
  onBuy,
  onWear,
}: {
  displayName: string | null;
  style: ProfileStyle;
  owned: readonly string[];
  coins: number;
  busy: boolean;
  /** Open a slot's tab to choose what to wear. */
  onPick: (slot: Slot) => void;
  onBuy: (item: string, patch: Partial<ProfileStyle>) => void;
  onWear: (patch: Partial<ProfileStyle>) => void;
}) {
  const worn = wornItems(style);
  return (
    <section aria-label="What you're wearing" className="mt-3 flex flex-col gap-1.5">
      {SLOTS.map((slot) => {
        const item = worn[slot];
        return (
          // A jersey's five tier chips drop under its name on a phone rather than squeeze it.
          <div
            key={slot}
            className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-neutral-950/60 px-3 py-2"
          >
            <button
              onClick={() => onPick(slot)}
              className="flex min-w-[11rem] flex-1 items-center gap-3 text-left"
              aria-label={`Choose your ${SLOT_LABELS[slot].toLowerCase()}`}
            >
              <span className="flex h-10 w-14 shrink-0 items-center justify-center">
                {item ? (
                  <LockerPreview item={item} style={style} displayName={displayName} />
                ) : (
                  <Icon name="add" className="text-neutral-600" />
                )}
              </span>
              <span className="min-w-0">
                <span className="block text-3xs font-bold uppercase tracking-widest text-neutral-500">
                  {SLOT_LABELS[slot]}
                </span>
                <span className="block truncate text-xs font-semibold text-neutral-200">
                  {item ? item.label : "Nothing on"}
                </span>
              </span>
            </button>
            {item?.default ? (
              <span className="shrink-0 rounded-md bg-neutral-900 px-2 py-1 text-2xs font-bold text-neutral-500">
                Default
              </span>
            ) : (
              item && (
                <span className="ml-auto">
                  <LockerTierChips item={item} owned={owned} coins={coins} busy={busy} onBuy={onBuy} onWear={onWear} />
                </span>
              )
            )}
          </div>
        );
      })}
    </section>
  );
}
