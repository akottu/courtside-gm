import { useId, type CSSProperties, type ReactNode } from "react";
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
  // Every layer is drawn once; the lights and the pulse are only faded and scaled (globals.css), so the court is
  // never repainted while they run.
  return (
    <>
      {mirror && (
        <Feet>
          <Mirror id={id} paint={paint} />
        </Feet>
      )}
      {pulse && <Pulse accent={accent} />}
      {led && <Led accent={accent} three={three} />}
    </>
  );
}

/** An SVG over the half court in its own feet (50 x 47). */
function Feet({ className = "", style, children }: { className?: string; style?: CSSProperties; children: ReactNode }) {
  return (
    <svg
      className={`pointer-events-none absolute inset-0 h-full w-full overflow-visible ${className}`}
      style={style}
      viewBox="0 0 50 47"
      preserveAspectRatio="none"
      aria-hidden
    >
      {children}
    </svg>
  );
}

/** A polished floor: the lane reflected below the free-throw line, under a still gloss. */
function Mirror({ id, paint }: { id: string; paint: string }) {
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-fade`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={paint} stopOpacity=".55" />
          <stop offset="1" stopColor={paint} stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}-gloss`} x1="0" y1="0" x2="1" y2="1">
          <stop offset=".25" stopColor="#fff" stopOpacity="0" />
          <stop offset=".45" stopColor="#fff" stopOpacity=".3" />
          <stop offset=".6" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x={17} y={19} width={16} height={11} fill={`url(#${id}-fade)`} />
      <rect x={-25} y={-10} width={100} height={80} fill={`url(#${id}-gloss)`} />
    </g>
  );
}

const LED_PATHS = (three: string) => [three, "M17 0 V19 H33 V0", "M0 47 H50"];
/** The bulbs' spacing along the lines (in feet): a bulb, then room for the other two sets' bulbs. */
const BULB = 1.6;
const LED_SETS = 3;

/**
 * Marquee lights along the 3-point line, the lane and the half-court line: three sets of bulbs, each set a third of
 * the way along from the last, lit in turn so the light runs along the lines.
 */
function Led({ accent, three }: { accent: string; three: string }) {
  const period = BULB * LED_SETS * 2;
  return (
    <>
      {Array.from({ length: LED_SETS }, (_, k) => (
        <Feet
          key={k}
          className="court-story court-led"
          style={{
            animationDelay: `${(-1.2 * (LED_SETS - k)) / LED_SETS}s`,
            filter: `drop-shadow(0 0 .6px ${accent}) drop-shadow(0 0 1.4px ${accent})`,
          }}
        >
          {LED_PATHS(three).map((d, i) => (
            <path
              key={i}
              d={d}
              fill="none"
              stroke={accent}
              strokeWidth={0.6}
              strokeDasharray={`${BULB} ${period - BULB}`}
              strokeDashoffset={-k * BULB * 2}
              strokeLinecap="round"
            />
          ))}
        </Feet>
      ))}
    </>
  );
}

/**
 * The center mark glows with each beat, and each beat sends a ring of light out across the floor: page elements
 * (not SVG shapes), so the browser fades and grows them without drawing them again.
 */
function Pulse({ accent }: { accent: string }) {
  // Centered on the center mark: halfway across, on the half-court line.
  const at = (diameterFt: number): CSSProperties => ({
    left: "50%",
    top: "100%",
    width: `${(diameterFt / 50) * 100}%`,
    transform: "translate(-50%, -50%)",
  });
  const ring: CSSProperties = {
    background: `radial-gradient(closest-side, transparent 80%, rgba(255,255,255,.55) 93%, transparent 100%)`,
    mixBlendMode: "screen",
  };
  return (
    <div className="court-story pointer-events-none absolute inset-0" aria-hidden>
      <div className="absolute aspect-square" style={at(12)}>
        <div
          className="court-pulse-mark h-full w-full rounded-full"
          style={{ background: accent, mixBlendMode: "screen" }}
        />
      </div>
      {/* Two rings half a beat apart, so there's always one on its way out. */}
      {[0, -1.2].map((delay) => (
        <div key={delay} className="absolute aspect-square" style={at(120)}>
          <div
            className="court-pulse-ring h-full w-full rounded-full"
            style={{ ...ring, animationDelay: `${delay}s` }}
          />
        </div>
      ))}
    </div>
  );
}
