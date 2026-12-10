import CourtLines from "@/components/ui/CourtLines";
import { bestTier } from "@/domain/progression/cosmeticTiers";
import { courtInitials } from "@/components/ui/CourtFloor";
import Icon from "@/components/ui/Icon";
import type { ProfileStyle } from "@/domain/progression/cosmetics";
import { COURTS } from "@/domain/progression/premiumCosmetics";
import { achievementById } from "@/domain/progression/achievements";

/** Earned ones first, then the specials (dearest first), then the franchises A to Z. */
const ORDER = Object.entries(COURTS).sort(
  ([, a], [, b]) =>
    Number(!a.earnedBy) - Number(!b.earnedBy) ||
    Number(!!a.team) - Number(!!b.team) ||
    b.cost - a.cost ||
    a.label.localeCompare(b.label),
);

/** The locker's courts: the floor drawn behind your roster in games and on your profile. */
export default function CourtShop({
  displayName,
  style,
  owned,
  earned,
  coins,
  busy,
  onBuy,
  onWear,
}: {
  displayName: string | null;
  /** Achievements unlocked (some courts are earned before they're bought), or null while loading. */
  earned: ReadonlyMap<string, string> | null;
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
        Your court sits behind your roster in every game and on your profile. The first few are earned before
        they&rsquo;re for sale; the rest need only coins.
      </p>
      <div className="mt-2 grid max-h-96 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
        <button
          className={`flex h-28 items-center justify-center rounded-xl border text-xs ${!style.court ? "border-brand-500 bg-brand-500/10 text-brand-300" : "border-neutral-800 text-neutral-400 hover:border-neutral-600"}`}
          disabled={busy}
          onClick={() => onWear({ court: undefined, courtTier: undefined })}
        >
          No court
        </button>
        {ORDER.map(([id, c]) => {
          const have = owned.includes(`court:${id}`);
          const worn = style.court === id;
          const locked = !have && !!c.earnedBy && !earned?.has(c.earnedBy);
          const canBuy = !have && !locked && coins >= c.cost;
          const unlock = c.earnedBy ? achievementById.get(c.earnedBy) : undefined;
          return (
            <button
              key={id}
              className={`relative h-28 overflow-hidden rounded-xl border-2 text-left ${worn ? "border-brand-500" : "border-transparent hover:border-neutral-600"} ${!have && !canBuy ? "opacity-60" : ""}`}
              disabled={busy || (!have && !canBuy)}
              title={locked && unlock ? `Earn "${unlock.name}": ${unlock.description}` : undefined}
              onClick={() =>
                have
                  ? onWear({ court: id, courtTier: bestTier("court", id, owned) })
                  : onBuy(`court:${id}`, { court: id, courtTier: undefined })
              }
            >
              <CourtLines court={c} initials={courtInitials(displayName)} fit="height" />
              <span className="absolute inset-x-0 bottom-0 bg-black/70 px-2 py-1 text-2xs font-semibold text-white">
                {c.label}{" "}
                <span className="text-neutral-400">
                  {worn ? (
                    "· Wearing"
                  ) : have ? (
                    "· Owned"
                  ) : (
                    <>
                      · <Icon name="toll" /> {c.cost.toLocaleString()}
                    </>
                  )}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
}
