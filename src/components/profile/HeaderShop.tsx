import HeaderBanner from "@/components/ui/HeaderBanner";
import { bestTier } from "@/domain/progression/cosmeticTiers";
import Icon from "@/components/ui/Icon";
import { nameStyle, type ProfileStyle } from "@/domain/progression/cosmetics";
import { HEADERS } from "@/domain/progression/premiumCosmetics";

/** Moving ones first (dearest first), then the franchises A to Z. */
const ORDER = Object.entries(HEADERS).sort(([, a], [, b]) => b.cost - a.cost || a.label.localeCompare(b.label));

/** The locker's headers: the banner across the top of your profile. */
export default function HeaderShop({
  displayName,
  style,
  owned,
  coins,
  busy,
  onBuy,
  onWear,
}: {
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
        Your header runs across the top of your profile. No achievement needed.
      </p>
      <div className="mt-2 flex max-h-96 flex-col gap-2 overflow-y-auto pr-1">
        <button
          className={`rounded-xl border px-3 py-2 text-left text-xs ${!style.header ? "border-brand-500 bg-brand-500/10 text-brand-300" : "border-neutral-800 text-neutral-400 hover:border-neutral-600"}`}
          disabled={busy}
          onClick={() => onWear({ header: undefined, headerTier: undefined })}
        >
          No header
        </button>
        {ORDER.map(([id, h]) => {
          const have = owned.includes(`header:${id}`);
          const worn = style.header === id;
          const canBuy = !have && coins >= h.cost;
          return (
            <button
              key={id}
              className={`rounded-2xl border-2 text-left ${worn ? "border-brand-500" : "border-transparent hover:border-neutral-600"} ${!have && !canBuy ? "opacity-60" : ""}`}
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
