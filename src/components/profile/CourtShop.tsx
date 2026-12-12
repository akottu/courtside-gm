import CourtLines from "@/components/ui/CourtLines";
import { bestTier } from "@/domain/progression/cosmeticTiers";
import Icon from "@/components/ui/Icon";
import type { ProfileStyle } from "@/domain/progression/cosmetics";
import { COURTS } from "@/domain/progression/premiumCosmetics";
import { cosmeticTeamIndex } from "@/domain/progression/franchises";
import { achievementById } from "@/domain/progression/achievements";
import { emptyHooks, itemCategory, type LockerCategory } from "@/domain/progression/lockerSlots";
import { isKitKey, kitKey, KITS } from "@/domain/progression/practiceKits";

/** Earned ones first, then the specials (dearest first), then the franchises A to Z. */
const ORDER = Object.entries(COURTS).sort(
  ([, a], [, b]) =>
    // The teams A to Z, the Vancouver Grizzlies beside the Grizzlies.
    (a.team && b.team ? cosmeticTeamIndex(a.team) - cosmeticTeamIndex(b.team) : 0) ||
    Number(!a.earnedBy) - Number(!b.earnedBy) ||
    Number(!!a.team) - Number(!!b.team) ||
    b.cost - a.cost ||
    a.label.localeCompare(b.label),
);

/** The locker's courts in one category: the floor drawn behind your roster in games and on your profile. */
export default function CourtShop({
  category,
  style,
  owned,
  earned,
  coins,
  busy,
  onBuy,
  onWear,
}: {
  category: LockerCategory;
  /** Achievements unlocked (some courts are earned before they're bought), or null while loading. */
  earned: ReadonlyMap<string, string> | null;
  style: ProfileStyle;
  owned: string[];
  coins: number;
  busy: boolean;
  onBuy: (item: string, patch: Partial<ProfileStyle>) => void;
  onWear: (patch: Partial<ProfileStyle>) => void;
}) {
  // The defaults in the kits' own order (Fog first); the rest as ORDER has them.
  const courts =
    category === "default"
      ? KITS.map((k) => [kitKey(k.id), COURTS[kitKey(k.id)]] as const)
      : ORDER.filter(([id]) => itemCategory("court", id) === category);
  return (
    <>
      <p className="mt-3 text-2xs text-neutral-500">
        Your court sits behind your roster in every game and on your profile.
        {category === "special" && " Some are earned before they\u2019re for sale."}
      </p>
      <div className="mt-2 grid max-h-96 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
        {courts.map(([id, c]) => {
          const have = isKitKey(id) || owned.includes(`court:${id}`);
          const worn = style.court === id;
          const locked = !have && !!c.earnedBy && !earned?.has(c.earnedBy);
          const canBuy = !have && !locked && coins >= c.cost;
          const unlock = c.earnedBy ? achievementById.get(c.earnedBy) : undefined;
          return (
            <button
              key={id}
              className={`relative h-28 overflow-hidden rounded-xl border-2 text-left ${worn ? "border-brand-500" : "border-transparent hover:border-neutral-600"} ${have ? "" : "[&>:not(.tile-lock)]:opacity-40"}`}
              disabled={busy || (!have && !canBuy)}
              title={locked && unlock ? `Earn "${unlock.name}": ${unlock.description}` : undefined}
              onClick={() =>
                have
                  ? onWear({ court: id, courtTier: bestTier("court", id, owned) })
                  : onBuy(`court:${id}`, { court: id, courtTier: undefined })
              }
            >
              <CourtLines court={c} fit="height" />
              <span className="absolute inset-x-0 bottom-0 bg-black/70 px-2 py-1 text-2xs font-semibold text-white">
                {c.label}{" "}
                <span className="text-neutral-400">
                  {worn ? (
                    "· Wearing"
                  ) : isKitKey(id) ? (
                    ""
                  ) : have ? (
                    "· Owned"
                  ) : (
                    <>
                      · <Icon name="toll" /> {c.cost.toLocaleString()}
                    </>
                  )}
                </span>
              </span>
              {locked && (
                <span
                  aria-hidden
                  className="tile-lock pointer-events-none absolute inset-0 flex items-center justify-center"
                >
                  <Icon name="lock" className="text-3xl text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]" />
                </span>
              )}
            </button>
          );
        })}
        {Array.from({ length: emptyHooks("court", courts.length) }, (_, i) => (
          <div key={`hook-${i}`} aria-hidden className="h-28 rounded-xl border border-dashed border-neutral-900" />
        ))}
      </div>
    </>
  );
}
