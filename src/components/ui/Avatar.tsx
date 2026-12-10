import PlayerSilhouette from "./PlayerSilhouette";
import { firstHex, parseStyle, RINGS } from "@/domain/progression/cosmetics";
import { PREMIUM_SETS } from "@/domain/progression/premiumCosmetics";
import { JERSEY_EFFECTS, RING_EFFECTS, TIER_NAMES, tierEffects, type Tier } from "@/domain/progression/cosmeticTiers";
import { jerseyColors } from "@/domain/players/jerseyColors";
import { jerseyAvatarPlayer, NO_AVATAR } from "@/domain/players/jerseyAvatar";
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
 * Profile picture: a legend's jersey ("jersey:<id>"), a photo URL, or
 * initials, with an unlocked ring around it if one is equipped (see
 * src/domain/progression/cosmetics.ts for how that's stored). Uses a plain <img> rather than
 * next/image because avatar URLs come from whichever OAuth provider the user
 * signed in with, and so can't be pinned to a known remote pattern.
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
  /** A jersey's tier: II shines, III also glows. */
  tier: Tier;
  className?: string;
}) {
  const label = name ?? "GM";
  const dimension = { width: size, height: size };

  const legend = jerseyAvatarPlayer(url);
  if (legend) {
    const effects = tierEffects(JERSEY_EFFECTS, [], tier);
    return (
      <span
        style={{ ...dimension, ["--cosmetic-glow" as string]: jerseyColors(legend.teams).trim }}
        className={`inline-block shrink-0 ${effects.has("glow") ? "cosmetic-shine-glow" : effects.has("shine") ? "cosmetic-shine" : ""} ${className}`}
        title={`${label} · ${legend.name} #${jerseyNumber(legend)}${tier === 1 ? "" : ` ${TIER_NAMES[tier]}`}`}
      >
        <PlayerSilhouette
          teams={legend.teams}
          number={jerseyNumber(legend)}
          name={legend.name}
          className="h-full w-full"
        />
      </span>
    );
  }

  if (url && url !== NO_AVATAR) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt={label}
        referrerPolicy="no-referrer"
        style={dimension}
        className={`shrink-0 rounded-full border border-neutral-700 object-cover ${className}`}
      />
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
