import JerseyArt from "@/components/ui/JerseyArt";
import { bestTier } from "@/domain/progression/cosmeticTiers";
import type { ProfileStyle } from "@/domain/progression/cosmetics";
import {
  avatarJerseyKey,
  DEFAULT_NUMBER,
  designedJerseyAvatar,
  designedJerseyLabel,
  jerseyKit,
} from "@/domain/progression/jerseyKits";
import { emptyHooks, jerseyItems, tierOnePrice, type LockerCategory } from "@/domain/progression/lockerSlots";
import JerseyNumberField from "./JerseyNumberField";
import TileOverlay from "./TileOverlay";

const BLURBS: Partial<Record<LockerCategory, string>> = {
  colors: "Twelve solid colors with your number.",
  teams: "Every locker team, with the team's name over your number.",
  premium: "A gradient through the whole jersey, with your name arched over your number.",
};

/**
 * The locker's Colors, Teams and Premium jerseys: just bought, each with the GM's own number. A tile shows the jersey
 * at the best tier you own (tier I if you own none).
 */
export default function JerseyShop({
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
  const worn = avatarJerseyKey(style.avatar);
  const number = style.number ?? DEFAULT_NUMBER;
  return (
    <>
      <JerseyNumberField number={style.number} busy={busy} onSave={(n) => onWear({ number: n })} />
      <p className="mt-2 text-2xs text-neutral-500">{BLURBS[category]}</p>
      {jerseyItems(category).map(({ keys }, g) => (
        <div
          key={g}
          className={`mt-2 grid grid-cols-4 gap-2 ${category === "colors" ? "sm:grid-cols-6" : "sm:grid-cols-8"}`}
        >
          {keys.map((key) => {
            const item = `jersey:${key}`;
            const price = tierOnePrice("jersey", key) ?? 0;
            const have = owned.includes(item);
            const canBuy = !have && coins >= price;
            const tier = bestTier("jersey", key, owned);
            const kit = jerseyKit(key, tier ?? 1);
            const label = designedJerseyLabel(key) ?? key;
            const avatar = designedJerseyAvatar(key);
            return (
              <button
                key={key}
                title={label}
                className={`relative flex flex-col items-center gap-1 rounded-xl border p-1.5 transition ${worn === key ? "border-brand-500 bg-brand-500/10" : "border-neutral-800 bg-neutral-900/60 hover:border-neutral-600"} ${have ? "" : "[&>:not(.tile-lock)]:opacity-40"}`}
                disabled={busy || (!have && !canBuy)}
                onClick={() =>
                  have ? onWear({ avatar, avatarTier: tier }) : onBuy(item, { avatar, avatarTier: undefined })
                }
              >
                {kit && (
                  <JerseyArt
                    kit={kit}
                    number={number}
                    name={displayName}
                    disc
                    className="h-12 w-12"
                    label={`${label} #${number}`}
                  />
                )}
                <span className="w-full truncate text-center text-3xs text-neutral-400">{label}</span>
                {!have && <TileOverlay state="earned" price={price} affordable={canBuy} small />}
              </button>
            );
          })}
          {Array.from({ length: emptyHooks(category === "colors" ? "jerseySolid" : "jersey", keys.length) }, (_, i) => (
            <div key={`hook-${i}`} aria-hidden className="rounded-xl border border-dashed border-neutral-900" />
          ))}
        </div>
      ))}
    </>
  );
}
