import HeaderBanner from "@/components/ui/HeaderBanner";
import { bestTier } from "@/domain/progression/cosmeticTiers";
import Icon from "@/components/ui/Icon";
import { nameStyle, type ProfileStyle } from "@/domain/progression/cosmetics";
import { HEADERS } from "@/domain/progression/premiumCosmetics";
import { cosmeticTeamIndex } from "@/domain/progression/franchises";
import { itemCategory, type LockerCategory } from "@/domain/progression/lockerSlots";
import { isKitKey, kitKey, KITS } from "@/domain/progression/practiceKits";

/** Dearest first, then A to Z. */
const teamAt = (id: string) => cosmeticTeamIndex(id);
const ORDER = Object.entries(HEADERS).sort(
  ([ia, a], [ib, b]) =>
    // The teams A to Z (the Vancouver Grizzlies beside the Grizzlies); the rest dearest first.
    (teamAt(ia) >= 0 && teamAt(ib) >= 0 ? teamAt(ia) - teamAt(ib) : 0) ||
    b.cost - a.cost ||
    a.label.localeCompare(b.label),
);

/** The locker's headers in one category: the banner across the top of your profile. */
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
      <p className="mt-3 text-2xs text-neutral-500">
        Your banner runs across the top of your profile.{category !== "default" && " No achievement needed."}
      </p>
      <div className="mt-2 flex max-h-96 flex-col gap-2 overflow-y-auto pr-1">
        {(category === "default"
          ? KITS.map((k) => [kitKey(k.id), HEADERS[kitKey(k.id)]] as const)
          : ORDER.filter(([id]) => itemCategory("header", id) === category)
        ).map(([id, h]) => {
          const have = isKitKey(id) || owned.includes(`header:${id}`);
          const worn = style.header === id;
          const canBuy = !have && coins >= h.cost;
          return (
            <button
              key={id}
              className={`rounded-2xl border-2 text-left ${worn ? "border-brand-500" : "border-transparent hover:border-neutral-600"} ${have ? "" : "opacity-40"}`}
              disabled={busy || (!have && !canBuy)}
              onClick={() =>
                have
                  ? onWear({ header: id, headerTier: bestTier("header", id, owned) })
                  : onBuy(`header:${id}`, { header: id, headerTier: undefined })
              }
            >
              <HeaderBanner header={id} className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="truncate text-sm font-bold text-white" style={nameStyle(style.color, style.colorTier)}>
                  {displayName}
                </span>
                <span className="shrink-0 rounded-md bg-black/60 px-2 py-0.5 text-2xs font-semibold text-white">
                  {h.label}{" "}
                  <span className="text-neutral-300">
                    {worn ? (
                      "· Wearing"
                    ) : isKitKey(id) ? (
                      ""
                    ) : have ? (
                      "· Owned"
                    ) : (
                      <>
                        · <Icon name="toll" /> {h.cost.toLocaleString()}
                      </>
                    )}
                  </span>
                </span>
              </HeaderBanner>
            </button>
          );
        })}
      </div>
    </>
  );
}
