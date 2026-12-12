import PlayerSilhouette from "./PlayerSilhouette";
import PracticePinny from "./PracticePinny";
import { firstHex, parseStyle, RINGS } from "@/domain/progression/cosmetics";
import { PREMIUM_SETS } from "@/domain/progression/premiumCosmetics";
import { JERSEY_EFFECTS, RING_EFFECTS, TIER_NAMES, tierEffects, type Tier } from "@/domain/progression/cosmeticTiers";
import { jerseyAvatarPlayer } from "@/domain/players/jerseyAvatar";
import { pinnyKit } from "@/domain/progression/practiceKits";
import { jerseyNumber } from "@/domain/types";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "GM";
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

interface AvatarProps {
  name: string | null;
  url?: string | null;
  size?: number;
  className?: string;
}

/**
 * Profile picture: a legend's jersey ("jersey:<id>") or a practice pinny
 * ("pinny:<kit>"), with the ring worn around it (see
 * src/domain/progression/cosmetics.ts for how that's stored). Photos are never
 * shown; anything else (a guest, the CPU) is initials.
 */
export default function Avatar({ name, url, size = 32, className = "" }: AvatarProps) {
  const style = parseStyle(url);
  const pad = Math.max(2, Math.round(size * 0.09));
  const set = style.ring ? PREMIUM_SETS[style.ring] : undefined;
  const plain = style.ring ? RINGS[style.ring] : undefined;
  const picture = (inner: number, extra = "") => (
    <Picture name={name} url={style.avatar} size={inner} tier={style.avatarTier ?? 1} className={extra} />
  );
  if (!set && !plain) return picture(size, className);
  // A ring: the picture sits inside a circle of the ring's colors. II spins, III spins faster and pulses with light.
  const tier: Tier = style.ringTier ?? 1;
  const effects = tierEffects(RING_EFFECTS, [], tier);
  const background = set?.ring ?? plain!.css;
  const label = set?.label ?? plain!.label;
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full ${effects.has("glow") ? "cosmetic-pulse" : ""} ${className}`}
      style={{
        width: size,
        height: size,
        padding: pad,
        ["--cosmetic-glow" as string]: `${set?.glow ?? firstHex(background)}aa`,
      }}
      title={tier === 1 ? `${label} ring` : `${label} ring ${TIER_NAMES[tier]}`}
    >
      <span className="absolute inset-0 overflow-hidden rounded-full" aria-hidden>
        <span
          className={`absolute inset-0 ${effects.has("glow") ? "cosmetic-spin-fast" : effects.has("spin") ? "cosmetic-spin" : ""}`}
          style={{ background }}
        />
      </span>
      {picture(size - pad * 2, "relative")}
    </span>
  );
}

function Picture({
  name,
  url,
  size,
  tier,
  className = "",
}: {
  name: string | null;
  url: string | null;
  size: number;
  /** A jersey's tier: II a light sweeps across it, III a holo rainbow. */
  tier: Tier;
  className?: string;
}) {
  const label = name ?? "GM";
  const dimension = { width: size, height: size };

  const legend = jerseyAvatarPlayer(url);
  if (legend) {
    const effects = tierEffects(JERSEY_EFFECTS, [], tier);
    const foil = effects.has("holo") ? "holo" : effects.has("shine") ? "shine" : undefined;
    return (
      <span
        style={dimension}
        className={`inline-block shrink-0 ${className}`}
        title={`${label} · ${legend.name} #${jerseyNumber(legend)}${tier === 1 ? "" : ` ${TIER_NAMES[tier]}`}`}
      >
        <PlayerSilhouette
          teams={legend.teams}
          number={jerseyNumber(legend)}
          name={legend.name}
          className="h-full w-full"
          foil={foil}
        />
      </span>
    );
  }

  const pinny = pinnyKit(url);
  if (pinny) {
    return (
      <span style={dimension} className={`inline-block shrink-0 ${className}`} title={label}>
        <PracticePinny kit={pinny} className="h-full w-full" />
      </span>
    );
  }

  return (
    <span
      style={{ ...dimension, fontSize: Math.max(10, Math.round(size * 0.38)) }}
      className={`flex shrink-0 items-center justify-center rounded-full border border-neutral-700 bg-neutral-800 font-bold text-neutral-300 ${className}`}
      aria-hidden="true"
    >
      {initials(label)}
    </span>
  );
}
