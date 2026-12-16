import PlayerSilhouette from "./PlayerSilhouette";
import type { Kit } from "@/domain/players/jerseyEras";
import PracticePinny from "./PracticePinny";
import { firstHex, parseStyle, ringMotion, RINGS, type RingMotion } from "@/domain/progression/cosmetics";
import {
  jerseyFoil,
  jerseySparkles,
  RING_EFFECTS,
  TIER_NAMES,
  tierEffects,
  type Tier,
} from "@/domain/progression/cosmeticTiers";
import { jerseyGroup } from "@/domain/progression/lockerSlots";
import Glints, { type GlintSpot } from "./Glints";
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
/** Glints on the ring itself (% of the avatar), a third of the way round from each other. */
const RING_GLINTS: GlintSpot[] = [
  [50, 5, 0],
  [89, 72, 0.8],
  [11, 72, 1.6],
];

/** Each ring motion's moving layer under the ring's own art (RingMotion, src/domain/progression/cosmetics.ts). */
const MOTION_LAYER: Partial<Record<RingMotion, string>> = {
  spin: "cosmetic-spin",
  ember: "cosmetic-ember",
  whirl: "cosmetic-whirl",
  glimmer: "cosmetic-spin-slow",
};
const TRAVELLING_LIGHT = "conic-gradient(transparent 0 68%,rgba(255,255,255,0.6) 86%,transparent 100%)";
/** Light laid over the ring for the motions that don't move the art itself. */
const MOTION_OVERLAYS: Partial<Record<RingMotion, { className: string; background: string; size?: string }[]>> = {
  light: [{ className: "cosmetic-spin", background: TRAVELLING_LIGHT }],
  pearl: [{ className: "cosmetic-pearl", background: "rgba(255,255,255,0.55)" }],
  sheen: [
    {
      className: "cosmetic-sheen",
      background: "linear-gradient(110deg,transparent 40%,rgba(255,255,255,0.8) 50%,transparent 60%)",
      size: "300% 100%",
    },
  ],
  glimmer: [
    {
      className: "cosmetic-spin-back",
      background: "repeating-conic-gradient(rgba(255,255,255,0.55) 0 5deg,transparent 12deg 45deg)",
    },
  ],
  twin: [
    { className: "cosmetic-spin", background: TRAVELLING_LIGHT },
    { className: "cosmetic-spin-back", background: TRAVELLING_LIGHT },
  ],
};
/** Each motion's loop at tier II, in seconds (globals.css); III runs it in 60% of that. */
const MOTION_SECONDS: Record<RingMotion, number> = {
  spin: 4,
  light: 4,
  pearl: 3,
  ember: 2.8,
  sheen: 2.6,
  whirl: 3.2,
  glimmer: 8,
  twin: 4,
};

export default function Avatar({ name, url, size = 32, className = "" }: AvatarProps) {
  const style = parseStyle(url);
  const pad = Math.max(2, Math.round(size * 0.09));
  const plain = style.ring ? RINGS[style.ring] : undefined;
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
  if (!plain) return picture(size, className);
  // A ring: the picture sits inside a circle of the ring's colors. II moves in its finish's own way (a spin, a light
  // travelling round, a sheen...), III moves faster and pulses with light, IV has glints circling with it, V a comet
  // of light racing round it inside a breathing halo of its own colors.
  const tier: Tier = style.ringTier ?? 1;
  const effects = tierEffects(RING_EFFECTS, [], tier);
  const motion = ringMotion(style.ring!);
  const moving = effects.has("spin");
  // From III the motion runs faster (the classes' own durations, cut).
  const speed = effects.has("glow") ? { animationDuration: `${MOTION_SECONDS[motion] * 0.6}s` } : {};
  const background = plain.css;
  const label = plain.label;
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full ${effects.has("glow") ? "cosmetic-pulse" : ""} ${className}`}
      style={{
        width: size,
        height: size,
        padding: pad,
        ["--cosmetic-glow" as string]: `${plain.glow ?? firstHex(background)}aa`,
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
        {/* II on: the ring's own motion (its finish's), III on faster. */}
        <span
          className={`absolute inset-0 ${moving ? (MOTION_LAYER[motion] ?? "") : ""}`}
          style={{ background, ...(moving && MOTION_LAYER[motion] ? speed : {}) }}
        />
        {moving &&
          (MOTION_OVERLAYS[motion] ?? []).map((o, i) => (
            <span
              key={i}
              className={`absolute inset-0 rounded-full ${o.className}`}
              style={{ background: o.background, backgroundSize: o.size, mixBlendMode: "screen", ...speed }}
            />
          ))}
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
