import { useState } from "react";
import CourtLines from "@/components/ui/CourtLines";
import HeaderBanner from "@/components/ui/HeaderBanner";
import Icon from "@/components/ui/Icon";
import { type ProfileStyle } from "@/domain/progression/cosmetics";
import { bestTier, withTier } from "@/domain/progression/cosmeticTiers";
import {
  courtOf,
  MIX_COLORS,
  MIX_PARTS,
  MIX_SHADES,
  MIX_STYLE_LABELS,
  MIX_STYLES,
  mixColorItem,
  mixId,
  mixStyleItem,
  parseMix,
  type MixColor,
  type MixSlot,
} from "@/domain/progression/cosmeticMixes";
import { tierOnePrice } from "@/domain/progression/lockerSlots";
import NameText from "@/components/ui/NameText";

const cap = (w: string) => w[0].toUpperCase() + w.slice(1);

/**
 * Build your own banner or court, like a jersey kit: pick a style, then a color for each of its parts, and see it
 * as you go. A style is bought once for every build in it; each color is unlocked by owning its solid in the same
 * tab (white is everyone's). src/domain/progression/cosmeticMixes.
 */
export default function MixBuilder({
  slot,
  displayName,
  style,
  owned,
  coins,
  busy,
  onBuy,
  onWear,
}: {
  slot: MixSlot;
  displayName?: string | null;
  style: ProfileStyle;
  owned: string[];
  coins: number;
  busy: boolean;
  onBuy: (item: string, patch: Partial<ProfileStyle>) => void;
  onWear: (patch: Partial<ProfileStyle>) => void;
}) {
  const wornId = slot === "header" ? style.header : style.court;
  const worn = wornId ? parseMix(slot, wornId) : null;
  const unlockedColor = (c: MixColor) => {
    const item = mixColorItem(slot, c);
    return !item || owned.includes(`${slot}:${item}`);
  };
  const styles: readonly string[] = MIX_STYLES[slot];
  const [picked, setPicked] = useState<string>(worn?.style ?? styles[0]);
  const parts = MIX_PARTS[slot][picked];
  // Start from what's worn, or the first colors unlocked (red, blue, white... to show something either way).
  const starting = (): MixColor[] => {
    if (worn && worn.style === picked) return worn.colors;
    const mine = MIX_COLORS.filter((c) => c !== "white" && unlockedColor(c));
    const fallback: MixColor[] = ["red", "blue", "yellow", "green"];
    return parts.map((p, i) => (p.white && i > 0 ? "white" : (mine[i] ?? fallback[i])));
  };
  const [colors, setColors] = useState<MixColor[]>(starting);
  const current = colors.length === parts.length ? colors : starting();
  const id = mixId(picked, current);
  const item = mixStyleItem(picked);
  const ownsStyle = owned.includes(`${slot}:${item}`);
  const price = tierOnePrice(slot, item) ?? 0;
  const missing = current.filter((c) => !unlockedColor(c));
  const tier = bestTier(slot, item, owned);
  const patch: Partial<ProfileStyle> =
    slot === "header" ? { header: id, headerTier: tier } : { court: id, courtTier: tier };

  const pick = (s: string) => {
    setPicked(s);
    setColors([]);
  };
  const paint = (i: number, c: MixColor) => setColors(current.map((x, j) => (j === i ? c : x)));

  return (
    <section className="mt-4 rounded-2xl border border-neutral-800 bg-neutral-900/60 p-3">
      <h3 className="text-sm font-bold text-white">Build your own</h3>
      <p className="mt-0.5 text-2xs text-neutral-500">
        Buy a style once, then build it in any colors you own: each {slot === "header" ? "banner" : "court"} above
        unlocks its color. White is everyone&apos;s.
      </p>

      <div className="mt-2 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Style">
        {styles.map((s) => {
          const has = owned.includes(`${slot}:${mixStyleItem(s)}`);
          return (
            <button
              key={s}
              role="radio"
              aria-checked={s === picked}
              className={`rounded-lg px-2.5 py-1 text-2xs font-bold ${s === picked ? "bg-brand-500 text-neutral-950" : "bg-neutral-800 text-neutral-200 hover:bg-neutral-700"}`}
              onClick={() => pick(s)}
            >
              {MIX_STYLE_LABELS[slot][s]}
              {!has && (
                <span className="ml-1 opacity-75">
                  <Icon name="toll" /> {(tierOnePrice(slot, mixStyleItem(s)) ?? 0).toLocaleString()}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* The preview plays while the pointer is over it, whatever the effects setting. */}
      <div className="fx-preview mt-3">
        {slot === "header" ? (
          <HeaderBanner header={withTier(id, tier)} className="flex items-center gap-3 px-4 py-3">
            <NameText
              text={displayName}
              color={style.color}
              tier={style.colorTier}
              className="truncate text-sm font-bold text-white"
            />
          </HeaderBanner>
        ) : (
          <div className="relative mx-auto h-40 max-w-xs overflow-hidden rounded-xl">
            <CourtLines court={courtOf(id)!} fit="height" tier={tier ?? 1} />
          </div>
        )}
      </div>

      {parts.map((part, i) => (
        <div key={i} className="mt-2">
          <div className="text-2xs font-semibold text-neutral-400">{part.label}</div>
          <div className="mt-1 flex flex-wrap gap-1" role="radiogroup" aria-label={part.label}>
            {MIX_COLORS.filter((c) => c !== "white" || part.white).map((c) => {
              const open = unlockedColor(c);
              const on = current[i] === c;
              return (
                <button
                  key={c}
                  role="radio"
                  aria-checked={on}
                  aria-label={`${cap(c)}${open ? "" : " (locked)"}`}
                  title={open ? cap(c) : `${cap(c)}: buy the ${cap(c)} ${slot === "header" ? "banner" : "court"} first`}
                  className={`relative h-7 w-7 rounded-full border-2 ${on ? "border-brand-500" : "border-neutral-700"}`}
                  style={{ background: MIX_SHADES[c][1] }}
                  onClick={() => paint(i, c)}
                >
                  {!open && (
                    <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/55 text-2xs text-white">
                      <Icon name="lock" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ))}

      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="text-2xs text-neutral-500">
          {missing.length > 0
            ? `Unlock ${missing.map(cap).join(", ")} first: buy ${missing.length === 1 ? "its" : "their"} solid ${slot === "header" ? "banner" : "court"}.`
            : ownsStyle
              ? `${MIX_STYLE_LABELS[slot][picked]} is yours.`
              : `${MIX_STYLE_LABELS[slot][picked]} unlocks every build in it.`}
        </span>
        {wornId === id ? (
          <span className="rounded-lg bg-neutral-800 px-3 py-1.5 text-2xs font-bold text-neutral-300">Wearing</span>
        ) : ownsStyle ? (
          <button
            className="rounded-lg bg-brand-500 px-3 py-1.5 text-2xs font-bold text-neutral-950 disabled:opacity-40"
            disabled={busy || missing.length > 0}
            onClick={() => onWear(patch)}
          >
            Wear
          </button>
        ) : (
          <button
            className="rounded-lg bg-amber-500/20 px-3 py-1.5 text-2xs font-bold text-amber-200 hover:bg-amber-500/30 disabled:opacity-40"
            disabled={busy || missing.length > 0 || coins < price}
            onClick={() => onBuy(`${slot}:${item}`, patch)}
          >
            Buy {MIX_STYLE_LABELS[slot][picked]} <Icon name="toll" /> {price.toLocaleString()}
          </button>
        )}
      </div>
    </section>
  );
}
