import CourtLines from "@/components/ui/CourtLines";
import { bestTier } from "@/domain/progression/cosmeticTiers";
import MixBuilder from "./MixBuilder";
import TileOverlay from "./TileOverlay";
import { useState } from "react";
import type { ProfileStyle } from "@/domain/progression/cosmetics";
import { COURTS, PREMIUM_SECTIONS } from "@/domain/progression/premiumCosmetics";
import { premiumUnlock } from "@/domain/progression/achievements";
import {
  emptyHooks,
  lockerItems,
  tierOnePrice,
  unlockHint,
  type LockerCategory,
} from "@/domain/progression/lockerSlots";
import { isKitKey } from "@/domain/progression/practiceKits";
import PremiumSetNote from "./PremiumSetNote";

/** The locker's courts in one category: the floor drawn behind your roster in games and on your profile. */
export default function CourtShop({
  category,
  style,
  owned,
  unlocked,
  coins,
  busy,
  onBuy,
  onWear,
}: {
  category: LockerCategory;
  style: ProfileStyle;
  owned: string[];
  /** The Premium courts unlocked by their achievements, or null while loading. */
  unlocked: ReadonlySet<string> | null;
  coins: number;
  busy: boolean;
  onBuy: (item: string, patch: Partial<ProfileStyle>) => void;
  onWear: (patch: Partial<ProfileStyle>) => void;
}) {
  // The locked court tapped to show how to earn it.
  const [revealed, setRevealed] = useState<string | null>(null);
  const groups = lockerItems("court", category);
  return (
    <>
      <p className="mt-3 text-2xs text-neutral-500">
        Your court sits behind your roster in every game and on your profile.
        {category === "premium" && " Each one is earned before it’s for sale."}
      </p>
      {groups.map((ids, g) => (
        <div key={g}>
          {/* Premium courts and banners come in two: their stories or scenes, then the sets. */}
          {category === "premium" && PREMIUM_SECTIONS.court[g]?.[0] && (
            <h3 className="mt-3 text-2xs font-bold uppercase tracking-wider text-neutral-400">
              {PREMIUM_SECTIONS.court[g][0]}
            </h3>
          )}
          {category === "premium" && PREMIUM_SECTIONS.court[g]?.[0] === "Sets" && <PremiumSetNote className="mt-1" />}
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {ids.map((id) => {
              const c = COURTS[id];
              const price = tierOnePrice("court", id) ?? 0;
              const have = isKitKey(id) || owned.includes(`court:${id}`);
              const worn = style.court === id;
              const unlock = category === "premium" ? premiumUnlock("court", id) : undefined;
              const locked = !have && !!unlock && !unlocked?.has(id);
              const canBuy = !have && !locked && coins >= price;
              return (
                <button
                  key={id}
                  className={`fx-preview relative h-28 overflow-hidden rounded-xl border-2 text-left ${worn ? "border-brand-500" : "border-transparent hover:border-neutral-600"} ${have ? "" : "[&>:not(.tile-lock)]:opacity-40"}`}
                  disabled={busy || (!have && !locked && !canBuy)}
                  title={locked && unlock ? `Earn "${unlock.name}": ${unlock.description}` : undefined}
                  onClick={() =>
                    locked
                      ? setRevealed((r) => (r === id ? null : id))
                      : have
                        ? onWear({ court: id, courtTier: bestTier("court", id, owned) })
                        : onBuy(`court:${id}`, { court: id, courtTier: undefined })
                  }
                >
                  <CourtLines court={c} fit="height" />
                  <span className="absolute inset-x-0 bottom-0 bg-black/70 px-2 py-1 text-2xs font-semibold text-white">
                    {c.label} {worn && <span className="text-neutral-400">· Wearing</span>}
                  </span>
                  {!have && (
                    <TileOverlay
                      state={locked ? "locked" : "earned"}
                      price={price}
                      affordable={canBuy}
                      hint={unlock && unlockHint(unlock.description)}
                      revealed={revealed === id}
                    />
                  )}
                </button>
              );
            })}
            {Array.from({ length: emptyHooks("court", ids.length) }, (_, i) => (
              <div key={`hook-${i}`} aria-hidden className="h-28 rounded-xl border border-dashed border-neutral-900" />
            ))}
          </div>
        </div>
      ))}
      {category === "colors" && (
        <MixBuilder slot="court" style={style} owned={owned} coins={coins} busy={busy} onBuy={onBuy} onWear={onWear} />
      )}
    </>
  );
}
