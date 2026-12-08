import PlayerSilhouette from "./PlayerSilhouette";
import { parseStyle, RINGS } from "@/domain/progression/cosmetics";
import { PREMIUM_SETS, TIER_NAMES } from "@/domain/progression/premiumCosmetics";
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
  if (set) {
    // A premium ring: II spins, III spins faster and pulses with light.
    const tier = style.ringTier ?? 1;
    return (
      <span
        className={`relative inline-flex shrink-0 items-center justify-center rounded-full ${tier === 3 ? "cosmetic-pulse" : ""} ${className}`}
        style={{ width: size, height: size, padding: pad, ["--cosmetic-glow" as string]: `${set.glow}aa` }}
        title={`${set.label} ring ${TIER_NAMES[tier]}`}
      >
        <span className="absolute inset-0 overflow-hidden rounded-full" aria-hidden>
          <span
            className={`absolute inset-0 ${tier === 3 ? "cosmetic-spin-fast" : tier === 2 ? "cosmetic-spin" : ""}`}
            style={{ background: set.ring }}
          />
        </span>
        <Picture name={name} url={style.avatar} size={size - pad * 2} className="relative" />
      </span>
    );
  }
  const ring = style.ring ? RINGS[style.ring] : undefined;
  if (!ring) return <Picture name={name} url={style.avatar} size={size} className={className} />;
  // A ring: the picture sits inside a thin circle of the ring's gradient.
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full ${className}`}
      style={{ width: size, height: size, background: ring.css, padding: pad }}
      title={`${ring.label} ring`}
    >
      <Picture name={name} url={style.avatar} size={size - pad * 2} />
    </span>
  );
}

function Picture({
  name,
  url,
  size,
  className = "",
}: {
  name: string | null;
  url: string | null;
  size: number;
  className?: string;
}) {
  const label = name ?? "GM";
  const dimension = { width: size, height: size };

  const legend = jerseyAvatarPlayer(url);
  if (legend) {
    return (
      <span
        style={dimension}
        className={`inline-block shrink-0 ${className}`}
        title={`${label} · ${legend.name} #${jerseyNumber(legend)}`}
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
