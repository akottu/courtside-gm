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

function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/**
 * Trim and number color: the team's secondary when it reads against the
 * jersey body, otherwise white or near-black, whichever contrasts more.
 */
function trimColor({ primary, secondary }: TeamColors): string {
  // Secondary has to read against the jersey and against the card's near-black
  // background (the Bulls' black trim would vanish there).
  if (contrastRatio(primary, secondary) >= 2.2 && relativeLuminance(secondary) >= 0.03) return secondary;
  return relativeLuminance(primary) > 0.35 ? "#111111" : "#FFFFFF";
}

/** Very dark jerseys (Nets, Nuggets, Pelicans) get lifted slightly off the card's near-black. */
function bodyColor({ primary }: TeamColors): string {
  return relativeLuminance(primary) < 0.03 ? mix(primary, WHITE, 0.12) : primary;
}

// A sleeveless basketball jersey: straps, a scooped neck, armholes, flat hem.
const JERSEY_PATH =
  "M31 12 L41 12 Q50 27 59 12 L69 12 Q69 29 80 33 L80 88 Q50 92 20 88 L20 33 Q31 29 31 12 Z";

interface PlayerSilhouetteProps {
  teams: string[] | undefined;
  number: number | undefined;
  name?: string;
  /** Tailwind sizing for the square frame, e.g. "h-24 w-24". */
  className?: string;
}

/**
 * Team-colored jersey with the player's number, used in place of a player
 * photo. Flat shapes only, so it stays legible from 32px on a profile row up
 * to 96px on the draft card.
 */
export default function PlayerSilhouette({ teams, number, name, className = "" }: PlayerSilhouetteProps) {
  const colors = colorsForPlayer(teams);
  const body = bodyColor(colors);
  const trim = trimColor(colors);
  const label = number === undefined ? "" : String(number);

  return (
    <div className={`relative shrink-0 overflow-hidden rounded-full border border-white/10 bg-[#0C0C0E] ${className}`}>
      <svg
        viewBox="0 0 100 100"
        className="h-full w-full"
        role="img"
        aria-label={name ? `${name}${number === undefined ? "" : `, number ${number}`}` : "Player"}
      >
        <g transform="translate(50 52) scale(0.82) translate(-50 -50)">
          <path d={JERSEY_PATH} fill={body} stroke={trim} strokeWidth="3.5" strokeLinejoin="round" />
          {/* Side panel stripes */}
          <path d="M24 46 L24 86 M76 46 L76 86" stroke={trim} strokeWidth="2" opacity="0.6" />
          {label && (
            <text
              x="50"
              y="60"
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={label.length > 1 ? 30 : 34}
              fontWeight="900"
              fill={trim}
              style={{ fontFamily: "var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif" }}
            >
              {label}
            </text>
          )}
        </g>
      </svg>
    </div>
  );
}
