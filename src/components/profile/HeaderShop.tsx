import HeaderBanner from "@/components/ui/HeaderBanner";
import { bestTier } from "@/domain/progression/cosmeticTiers";
import TileOverlay from "./TileOverlay";
import { type ProfileStyle } from "@/domain/progression/cosmetics";
import { BANNERS } from "@/domain/progression/bannerStyles";
import { lockerItems, tierOnePrice, type LockerCategory } from "@/domain/progression/lockerSlots";
import { isKitKey } from "@/domain/progression/practiceKits";
import NameText from "@/components/ui/NameText";

/** The locker's banners in one category: the banner across the top of your profile. Every banner is just bought. */
export default function HeaderShop({
  category,
  displayName,
  style,
  owned,
  coins,
  busy,
  onBuy,
  onWear,
}: {
  category: LockerCategory;
  displayName: string | null;
  style: ProfileStyle;
  owned: string[];
  coins: number;
  busy: boolean;
  onBuy: (item: string, patch: Partial<ProfileStyle>) => void;
  onWear: (patch: Partial<ProfileStyle>) => void;
}) {
  return (
    <>
      <p className="mt-3 text-2xs text-neutral-500">Your banner runs across the top of your profile.</p>
      {lockerItems("header", category).map((ids, g) => (
        <div key={g} className="mt-2 flex flex-col gap-2">
          {ids.map((id) => {
            const h = BANNERS[id];
            const price = tierOnePrice("header", id) ?? 0;
            const have = isKitKey(id) || owned.includes(`header:${id}`);
            const worn = style.header === id;
            const canBuy = !have && coins >= price;
            return (
              <button
                key={id}
                className={`fx-preview relative rounded-2xl border-2 text-left ${worn ? "border-brand-500" : "border-transparent hover:border-neutral-600"} ${have ? "" : "[&>:not(.tile-lock)]:opacity-40"}`}
                disabled={busy || (!have && !canBuy)}
                onClick={() =>
                  have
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
                {!have && <TileOverlay state="earned" price={price} affordable={canBuy} />}
              </button>
            );
          })}
        </div>
      ))}
    </>
  );
}
