import PlayerSilhouette from "./PlayerSilhouette";
import type { Kit } from "@/domain/players/jerseyEras";
import PracticePinny from "./PracticePinny";
import { parseStyle, ringArt, RINGS } from "@/domain/progression/cosmetics";
import { beadCount, mix, ropeStrands, type RingLayer } from "@/domain/progression/ringStyles";
import { jerseyFoil, jerseySparkles, TIER_NAMES, type Tier } from "@/domain/progression/cosmeticTiers";
import { jerseyGroup } from "@/domain/progression/lockerSlots";
import { jerseyAvatarPlayer, jerseyKey } from "@/domain/players/jerseyAvatar";
import { pinnyKit } from "@/domain/progression/practiceKits";
import { jerseyNumber } from "@/domain/types";
import { kitSeason } from "@/domain/players/jerseyEras";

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
  const ring = style.ring ? RINGS[style.ring] : undefined;
  const picture = (inner: number, extra = "") => (
    <Picture
      name={name}
      url={style.avatar}
      size={inner}
      tier={style.avatarTier ?? 1}
      kit={style.uniform}
      className={extra}
    />
  );
  const tier: Tier = style.ringTier ?? 1;
  const art = ringArt(style.ring, tier);
  if (!ring || !art) return picture(size, className);
  // A ring: the picture sits inside a band of the ring's art (src/domain/progression/ringStyles ringArt), each
  // layer a circle the size of the ring, cut to its part of the band. Only tier V moves.
  const inner = 1 - (2 * pad) / size;
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full ${className}`}
      style={{ width: size, height: size, padding: pad }}
      title={tier === 1 ? `${ring.label} ring` : `${ring.label} ring ${TIER_NAMES[tier]}`}
    >
      <span className="absolute inset-0 overflow-hidden rounded-full" aria-hidden>
        {art.layers.map((layer, i) => (
          <span
            key={i}
            className={`absolute inset-0 rounded-full ${SPIN[layer.spin ?? "none"]}`}
            style={layerStyle(layer, inner, size)}
          />
        ))}
        {art.beads && <Beads colors={art.beads} inner={inner} />}
        {art.rope && <Rope color={art.rope[0]} dark={art.rope[1]} inner={inner} />}
      </span>
      {picture(size - pad * 2, "relative")}
    </span>
  );
}

const SPIN = { cw: "cosmetic-spin", ccw: "cosmetic-spin-back", none: "" } as const;

/** A layer's own style: its background, cut to its part of the band (a soft edge half a pixel wide). */
function layerStyle(layer: RingLayer, inner: number, size: number) {
  const at = (x: number) => +((inner + x * (1 - inner)) * 100).toFixed(2);
  const soft = 100 / size;
  const mask = layer.band
    ? `radial-gradient(closest-side,transparent ${at(layer.band[0]) - soft}%,#000 ${at(layer.band[0])}%,#000 ${at(layer.band[1])}%,transparent ${at(layer.band[1]) + soft}%)`
    : layer.mask;
  return {
    background: layer.background,
    ...(mask ? { WebkitMaskImage: mask, maskImage: mask } : {}),
    ...(layer.light ? { mixBlendMode: "screen" as const } : {}),
  };
}

/** A rope round the band: strands of the color laid on the slant, each lit along its top and edged in the dark. */
function Rope({ color, dark, inner }: { color: string; dark: string; inner: number }) {
  const count = ropeStrands(inner);
  const mid = 25 * (1 + inner);
  const half = 25 * (1 - inner);
  const light = mix(color, "#FFFFFF", 0.5);
  return (
    <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full">
      {Array.from({ length: count }, (_, i) => {
        const deg = (i / count) * 360;
        const rad = ((deg - 90) * Math.PI) / 180;
        const [x, y] = [50 + mid * Math.cos(rad), 50 + mid * Math.sin(rad)];
        // Each strand leans 40 degrees off the band's own direction (the tangent there).
        const lean = deg + 40;
        return (
          <g key={i} transform={`translate(${x} ${y}) rotate(${lean})`}>
            <ellipse rx={half * 0.62} ry={half * 1.05} fill={color} stroke={dark} strokeWidth={half * 0.12} />
            <ellipse cx={-half * 0.18} rx={half * 0.16} ry={half * 0.7} fill={light} fillOpacity={0.7} />
          </g>
        );
      })}
    </svg>
  );
}

/** Beads round the middle of the band, in their colors in turn, each with a glint of light on it. */
function Beads({ colors, inner }: { colors: readonly string[]; inner: number }) {
  const count = beadCount(colors.length, inner);
  const mid = 25 * (1 + inner);
  const r = 25 * (1 - inner) * 0.92;
  return (
    <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full">
      {Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * 2 * Math.PI - Math.PI / 2;
        const [x, y] = [50 + mid * Math.cos(angle), 50 + mid * Math.sin(angle)];
        return (
          <g key={i}>
            <circle cx={x} cy={y} r={r} fill={colors[i % colors.length]} />
            <circle cx={x - r * 0.3} cy={y - r * 0.3} r={r * 0.35} fill="#FFFFFF" fillOpacity={0.45} />
          </g>
        );
      })}
    </svg>
  );
}

function Picture({
  name,
  url,
  size,
  tier,
  kit,
  className = "",
}: {
  name: string | null;
  url: string | null;
  size: number;
  /** A jersey's tier: II silver, III gold, IV its group's sheen, V that sheen sparkling (jerseyFoil). */
  tier: Tier;
  /** The jersey's kit when it isn't the team's free one. */
  kit?: Kit;
  className?: string;
}) {
  const label = name ?? "GM";
  const dimension = { width: size, height: size };

  const legend = jerseyAvatarPlayer(url);
  if (legend) {
    const foil = jerseyFoil(tier, jerseyGroup(jerseyKey(url) ?? "") ?? undefined);
    return (
      <span
        style={dimension}
        className={`inline-block shrink-0 ${className}`}
        title={`${label} · ${legend.name} #${jerseyNumber(legend)}${tier === 1 ? "" : ` ${TIER_NAMES[tier]}`}`}
      >
        <PlayerSilhouette
          teams={legend.teams}
          season={kitSeason(legend)}
          colorway={kit}
          number={jerseyNumber(legend)}
          name={legend.name}
          className="h-full w-full"
          disc
          foil={foil}
          sparkles={jerseySparkles(tier)}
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
