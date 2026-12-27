import CourtArt from "@/components/ui/CourtArt";
import { bestTier } from "@/domain/progression/cosmeticTiers";
import TileOverlay from "./TileOverlay";
import type { ProfileStyle } from "@/domain/progression/cosmetics";
import { courtLook, COURTS } from "@/domain/progression/courtStyles";
import { emptyHooks, lockerItems, tierOnePrice, type LockerCategory } from "@/domain/progression/lockerSlots";
import { isKitKey } from "@/domain/progression/practiceKits";

/**
 * The locker's courts in one category: the floor drawn behind your roster in games and on your profile. Every court
 * is just bought. A tile shows the court at the best tier you own (tier I if you own none).
 */
export default function CourtShop({
  category,
  style,
  owned,
  coins,
  busy,
  onBuy,
  onWear,
}: {
  category: LockerCategory;
  style: ProfileStyle;
  owned: string[];
  coins: number;
  busy: boolean;
  onBuy: (item: string, patch: Partial<ProfileStyle>) => void;
  onWear: (patch: Partial<ProfileStyle>) => void;
}) {
  return (
    <>
      <p className="mt-3 text-2xs text-neutral-500">
        Your court sits behind your roster in every game and on your profile.
      </p>
      {lockerItems("court", category).map((ids, g) => (
        <div key={g} className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {ids.map((id) => {
            const price = tierOnePrice("court", id) ?? 0;
            const have = isKitKey(id) || owned.includes(`court:${id}`);
            const worn = style.court === id;
            const canBuy = !have && coins >= price;
            const tier = bestTier("court", id, owned);
            const look = courtLook(id, tier ?? 1);
            return (
              <button
                key={id}
                className={`relative h-28 overflow-hidden rounded-xl border-2 text-left ${worn ? "border-brand-500" : "border-transparent hover:border-neutral-600"} ${have ? "" : "[&>:not(.tile-lock)]:opacity-40"}`}
                disabled={busy || (!have && !canBuy)}
                onClick={() =>
                  have
                    ? onWear({ court: id, courtTier: tier })
                    : onBuy(`court:${id}`, { court: id, courtTier: undefined })
                }
              >
                {look && <CourtArt look={look} fit="height" />}
                <span className="absolute inset-x-0 bottom-0 bg-black/70 px-2 py-1 text-2xs font-semibold text-white">
                  {COURTS[id].label} {worn && <span className="text-neutral-400">· Wearing</span>}
                </span>
                {!have && <TileOverlay state="earned" price={price} affordable={canBuy} />}
              </button>
            );
          })}
          {Array.from({ length: emptyHooks("court", ids.length) }, (_, i) => (
            <div key={`hook-${i}`} aria-hidden className="h-28 rounded-xl border border-dashed border-neutral-900" />
          ))}
        </div>
      ))}
    </>
  );
}
