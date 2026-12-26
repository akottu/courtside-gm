import HeaderBanner from "@/components/ui/HeaderBanner";
import { bestTier } from "@/domain/progression/cosmeticTiers";
import MixBuilder from "./MixBuilder";
import TileOverlay from "./TileOverlay";
import { useState } from "react";
import { type ProfileStyle } from "@/domain/progression/cosmetics";
import { HEADERS, PREMIUM_SECTIONS } from "@/domain/progression/premiumCosmetics";
import { premiumUnlock } from "@/domain/progression/achievements";
import { lockerItems, tierOnePrice, unlockHint, type LockerCategory } from "@/domain/progression/lockerSlots";
import { isKitKey } from "@/domain/progression/practiceKits";
import PremiumSetNote from "./PremiumSetNote";
import NameText from "@/components/ui/NameText";

/** The locker's banners in one category: the banner across the top of your profile. */
export default function HeaderShop({
  category,
  displayName,
  style,
  owned,
  unlocked,
  coins,
  busy,
  onBuy,
  onWear,
}: {
  category: LockerCategory;
  displayName: string | null;
  style: ProfileStyle;
  owned: string[];
  /** The Premium banners unlocked by their achievements, or null while loading. */
  unlocked: ReadonlySet<string> | null;
  coins: number;
  busy: boolean;
  onBuy: (item: string, patch: Partial<ProfileStyle>) => void;
  onWear: (patch: Partial<ProfileStyle>) => void;
}) {
  // The locked banner tapped to show how to earn it.
  const [revealed, setRevealed] = useState<string | null>(null);
  return (
    <>
      <p className="mt-3 text-2xs text-neutral-500">
        Your banner runs across the top of your profile.
        {category === "premium" && " Each one is earned before it’s for sale."}
      </p>
      {lockerItems("header", category).map((ids, g) => (
        <div key={g}>
          {/* Premium courts and banners come in two: their stories or scenes, then the sets. */}
          {category === "premium" && PREMIUM_SECTIONS.header[g]?.[0] && (
            <h3 className="mt-3 text-2xs font-bold uppercase tracking-wider text-neutral-400">
              {PREMIUM_SECTIONS.header[g][0]}
            </h3>
          )}
          {category === "premium" && PREMIUM_SECTIONS.header[g]?.[0] === "Sets" && <PremiumSetNote className="mt-1" />}
          <div className="mt-2 flex flex-col gap-2">
            {ids.map((id) => {
              const h = HEADERS[id];
              const price = tierOnePrice("header", id) ?? 0;
              const have = isKitKey(id) || owned.includes(`header:${id}`);
              const worn = style.header === id;
              const unlock = category === "premium" ? premiumUnlock("header", id) : undefined;
              const locked = !have && !!unlock && !unlocked?.has(id);
              const canBuy = !have && !locked && coins >= price;
              return (
                <button
                  key={id}
                  className={`fx-preview relative rounded-2xl border-2 text-left ${worn ? "border-brand-500" : "border-transparent hover:border-neutral-600"} ${have ? "" : "[&>:not(.tile-lock)]:opacity-40"}`}
                  disabled={busy || (!have && !locked && !canBuy)}
                  title={locked && unlock ? `Earn "${unlock.name}": ${unlock.description}` : undefined}
                  onClick={() =>
                    locked
                      ? setRevealed((r) => (r === id ? null : id))
                      : have
                        ? onWear({ header: id, headerTier: bestTier("header", id, owned) })
                        : onBuy(`header:${id}`, { header: id, headerTier: undefined })
                  }
                >
                  <HeaderBanner header={id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <NameText
                      text={displayName}
                      color={style.color}
                      tier={style.colorTier}
                      className="truncate text-sm font-bold text-white"
                    />
                    <span className="shrink-0 rounded-md bg-black/60 px-2 py-0.5 text-2xs font-semibold text-white">
                      {h.label} {worn && <span className="text-neutral-300">· Wearing</span>}
                    </span>
                  </HeaderBanner>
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
          </div>
        </div>
      ))}
      {category === "colors" && (
        <MixBuilder
          slot="header"
          displayName={displayName}
          style={style}
          owned={owned}
          coins={coins}
          busy={busy}
          onBuy={onBuy}
          onWear={onWear}
        />
      )}
    </>
  );
}
