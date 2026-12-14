import { useId, type CSSProperties } from "react";
import type { CourtEffect } from "@/domain/progression/cosmeticTiers";

/**
 * What a regular court's tiers add on the half court itself (COURT_LADDER in cosmeticTiers): the mirror shine (II),
 * LED lights running along the lines (III) and the center mark pulsing, each pulse sending a shimmer across the
 * floor (IV). Drawn in the half court's own feet (50 x 47), over the lines. The city's glow (II) is on the apron and
 * the spotlights and confetti (V) cover the whole floor: CourtLines and CourtConfetti draw those.
 */
export default function CourtTierFx({
  effects,
  paint,
  accent,
  three,
}: {
  effects: Set<CourtEffect>;
  /** The lane's color, for its reflection. */
  paint: string;
  /** A light color of the court's own, for its lights. */
  accent: string;
  /** The 3-point line's path, in feet. */
  three: string;
}) {
  const mirror = effects.has("mirror");
  const led = effects.has("led");
  const pulse = effects.has("pulse");
  // Ids of its own: a locker grid shows many courts, each with its own colors.
  const id = `ctf${useId().replace(/:/g, "")}`;
  if (!mirror && !led && !pulse) return null;
  return (
    <svg
      className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
      viewBox="0 0 50 47"
      preserveAspectRatio="none"
      aria-hidden
    >
      {mirror && <Mirror id={id} paint={paint} />}
      {pulse && <Pulse id={id} accent={accent} />}
      {led && <Led accent={accent} three={three} />}
    </svg>
  );
}

/** A polished floor: the lane reflected below the free-throw line, under a still gloss. */
function Mirror({ id, paint }: { id: string; paint: string }) {
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-fade`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={paint} stopOpacity=".42" />
          <stop offset="1" stopColor={paint} stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}-gloss`} x1="0" y1="0" x2="1" y2="1">
          <stop offset=".25" stopColor="#fff" stopOpacity="0" />
          <stop offset=".45" stopColor="#fff" stopOpacity=".2" />
          <stop offset=".6" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x={17} y={19} width={16} height={11} fill={`url(#${id}-fade)`} />
      <rect x={-25} y={-10} width={100} height={80} fill={`url(#${id}-gloss)`} />
    </g>
  );
}

const LED_PATHS = (three: string) => [three, "M17 0 V19 H33 V0", "M0 47 H50"];

/** Lights running along the 3-point line, the lane and the half-court line. */
function Led({ accent, three }: { accent: string; three: string }) {
  return (
    <g className="court-story">
      {LED_PATHS(three).map((d, i) => (
        <path
          key={i}
          d={d}
          fill="none"
          stroke={accent}
          strokeWidth={0.6}
          strokeDasharray="3 7"
          strokeLinecap="round"
          className="court-led"
          style={{
            animationDuration: `${1.6 + i * 0.3}s`,
            filter: `drop-shadow(0 0 .6px ${accent}) drop-shadow(0 0 1.4px ${accent})`,
          }}
        />
      ))}
    </g>
  );
}

/** The center mark glows with each beat, and each beat sends a ring of light out across the floor. */
function Pulse({ id, accent }: { id: string; accent: string }) {
  const ring: CSSProperties = { transformBox: "fill-box", transformOrigin: "center", mixBlendMode: "screen" };
  return (
    <g className="court-story">
      <defs>
        <radialGradient id={`${id}-ring`}>
          <stop offset=".8" stopColor={accent} stopOpacity="0" />
          <stop offset=".93" stopColor="#fff" stopOpacity=".55" />
          <stop offset="1" stopColor={accent} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx={25} cy={47} r={6} fill={accent} className="court-pulse-mark" style={{ mixBlendMode: "screen" }} />
      {/* Two rings half a beat apart, so there's always one on its way out. */}
      <circle cx={25} cy={47} r={60} fill={`url(#${id}-ring)`} className="court-pulse-ring" style={ring} />
      <circle
        cx={25}
        cy={47}
        r={60}
        fill={`url(#${id}-ring)`}
        className="court-pulse-ring"
        style={{ ...ring, animationDelay: "-1.2s" }}
      />
    </g>
  );
}
