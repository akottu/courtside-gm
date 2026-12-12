import PlayerSilhouette from "./PlayerSilhouette";
import PracticePinny from "./PracticePinny";
import { firstHex, parseStyle, RINGS } from "@/domain/progression/cosmetics";
import { PREMIUM_SETS } from "@/domain/progression/premiumCosmetics";
import { jerseyFoil, RING_EFFECTS, TIER_NAMES, tierEffects, type Tier } from "@/domain/progression/cosmeticTiers";
import Glints, { type GlintSpot } from "./Glints";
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
/** Glints on the ring itself (% of the avatar), a third of the way round from each other. */
const RING_GLINTS: GlintSpot[] = [
  [50, 5, 0],
  [89, 72, 0.8],
  [11, 72, 1.6],
];

export default function Avatar({ name, url, size = 32, className = "" }: AvatarProps) {
  const style = parseStyle(url);
  const pad = Math.max(2, Math.round(size * 0.09));
  const set = style.ring ? PREMIUM_SETS[style.ring] : undefined;
  const plain = style.ring ? RINGS[style.ring] : undefined;
  const picture = (inner: number, extra = "") => (
    <Picture name={name} url={style.avatar} size={inner} tier={style.avatarTier ?? 1} className={extra} />
  );
  if (!set && !plain) return picture(size, className);
  // A ring: the picture sits inside a circle of the ring's colors. II spins, III spins faster and pulses with light,
  // IV has glints circling with it, V a comet of light racing round it inside a breathing halo of its own colors.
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
      {effects.has("halo") && (
        <span
          className="cosmetic-halo pointer-events-none absolute rounded-full"
          style={{ inset: -Math.max(3, pad), background, filter: `blur(${Math.max(3, pad * 0.8)}px)` }}
          aria-hidden
        />
      )}
      <span className="absolute inset-0 overflow-hidden rounded-full" aria-hidden>
        <span
          className={`absolute inset-0 ${effects.has("glow") ? "cosmetic-spin-fast" : effects.has("spin") ? "cosmetic-spin" : ""}`}
          style={{ background }}
        />
        {/* V: a comet of white light racing round the band, its tail fading behind it. */}
        {effects.has("halo") && (
          <span
            className="cosmetic-comet absolute inset-0 rounded-full"
            style={{
              background:
                "conic-gradient(transparent 0deg 250deg,rgba(255,255,255,0.25) 300deg,#FFFFFF 356deg,transparent 360deg)",
              mixBlendMode: "screen",
            }}
          />
        )}
      </span>
      {picture(size - pad * 2, "relative")}
      {effects.has("glints") && (
        <span className="cosmetic-spin pointer-events-none absolute inset-0" aria-hidden>
          <Glints size={Math.max(6, Math.round(size * 0.22))} spots={RING_GLINTS} />
        </span>
      )}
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
  /** A jersey's tier: II to V, a silver, gold, diamond or prism sheen (jerseyFoil). */
  tier: Tier;
  className?: string;
}) {
  const label = name ?? "GM";
  const dimension = { width: size, height: size };

  const legend = jerseyAvatarPlayer(url);
  if (legend) {
    const foil = jerseyFoil(tier);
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
