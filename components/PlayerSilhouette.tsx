import { colorsForPlayer, type TeamColors } from "@/lib/teamColors";

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function mix(hex: string, towards: [number, number, number], amount: number): string {
  const [r, g, b] = hexToRgb(hex);
  const blend = (c: number, t: number) => Math.round(c + (t - c) * amount);
  return `rgb(${blend(r, towards[0])}, ${blend(g, towards[1])}, ${blend(b, towards[2])})`;
}

const WHITE: [number, number, number] = [255, 255, 255];
const MIN_FIGURE_LUMINANCE = 0.16;

/**
 * The figure is the team's primary color, lifted towards white when that color
 * is too dark to read on the card's near-black background — several teams
 * (Nets, Nuggets, Timberwolves) have primaries that would otherwise disappear.
 */
function figureColor({ primary, secondary }: TeamColors): string {
  const luminance = relativeLuminance(primary);
  if (luminance >= MIN_FIGURE_LUMINANCE) return primary;
  // Borrow some of the secondary first so the team still reads, then lift.
  const warmed = relativeLuminance(secondary) > luminance ? mix(primary, hexToRgb(secondary), 0.35) : primary;
  return mix(warmed, WHITE, 0.45);
}

interface PlayerSilhouetteProps {
  teams: string[] | undefined;
  number: number | undefined;
  name?: string;
  /** Tailwind sizing for the square frame, e.g. "h-24 w-24". */
  className?: string;
}

/**
 * Team-colored basketball silhouette used in place of a player photo: a
 * shooting pose over a subtle two-tone gradient of the team's colors, with
 * the player's jersey number on the chest. Flat shapes only — it has to stay
 * legible from 32px on a profile row up to 96px on the draft card.
 */
export default function PlayerSilhouette({ teams, number, name, className = "" }: PlayerSilhouetteProps) {
  const colors = colorsForPlayer(teams);
  const figure = figureColor(colors);
  // Scoped per team so two different teams on one screen don't share a defs id.
  const gradientId = `court-${colors.primary.replace("#", "")}-${colors.secondary.replace("#", "")}`;

  return (
    <div className={`relative shrink-0 overflow-hidden rounded-full border border-white/10 ${className}`}>
      <svg
        viewBox="0 0 100 100"
        className="h-full w-full"
        role="img"
        aria-label={name ? `${name}${number === undefined ? "" : `, number ${number}`}` : "Player"}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={colors.primary} stopOpacity="0.55" />
            <stop offset="100%" stopColor={colors.secondary} stopOpacity="0.3" />
          </linearGradient>
        </defs>

        {/* Dark base keeps the gradient subtle over the card rather than bright. */}
        <rect width="100" height="100" fill="#0C0C0E" />
        <rect width="100" height="100" fill={`url(#${gradientId})`} />

        <g fill={figure} stroke={figure} strokeLinecap="round" strokeLinejoin="round">
          {/* Ball, held up at the top of the shot */}
          <circle cx="72" cy="23" r="10" fill="none" strokeWidth="3.5" />
          <path
            d="M62 23 h20 M72 13 v20 M65 16 q7 7 0 14 M79 16 q-7 7 0 14"
            strokeWidth="1.5"
            fill="none"
            opacity="0.75"
          />

          {/* Legs first, so the torso sits over the hips with no seam */}
          <path d="M36 54 L33 73 L31 89" strokeWidth="9.5" fill="none" />
          <path d="M46 54 L50 72 L53 88" strokeWidth="9.5" fill="none" />

          {/* Arms, drawn from the shoulders outward */}
          <path d="M33 38 L24.5 32 L26 23" strokeWidth="8" fill="none" />
          <path d="M50 37 L58.5 31 L64.5 27" strokeWidth="8" fill="none" />

          {/* Torso: wide at the shoulders, tapering into the hips */}
          <path d="M34 29.5 L46.5 29.5 Q52 30.5 51.5 36.5 L48.5 58 L32 58 L28.5 36.5 Q28 30.5 34 29.5 Z" stroke="none" />

          {/* Head */}
          <circle cx="40" cy="19" r="8.5" stroke="none" />
        </g>

        {/* Jersey number on the chest */}
        {number !== undefined && (
          <text
            x="40"
            y="45"
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize={String(number).length > 1 ? 14 : 16}
            fontWeight="800"
            fill="#0C0C0E"
            fillOpacity="0.85"
            style={{ fontFamily: "var(--font-geist-mono), ui-monospace, monospace" }}
          >
            {number}
          </text>
        )}
      </svg>
    </div>
  );
}
