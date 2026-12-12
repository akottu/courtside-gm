import type { CSSProperties } from "react";
import type { CenterShape, Court, Floor, PaintStyle } from "@/domain/progression/premiumCosmetics";
import { COURT_EFFECTS, tierEffects, type Tier } from "@/domain/progression/cosmeticTiers";
import Glints from "./Glints";
import Spotlights from "./Spotlights";

/** Boards run end to end; the seams every few feet. */
const planks = (a: string, b: string, c: string) =>
  `repeating-linear-gradient(0deg,transparent 0 63px,rgba(0,0,0,.10) 63px 64px),repeating-linear-gradient(90deg,${a} 0 18px,${b} 18px 36px,${c} 36px 54px)`;

const FLOORS: Record<Floor, string> = {
  gold: `linear-gradient(115deg,transparent 35%,rgba(255,255,255,.22) 45%,transparent 55%),${planks("#D4A017", "#C9971A", "#E0B02C")}`,
  maple: planks("#C99A5E", "#BD8C50", "#D1A469"),
  blonde: planks("#E6C690", "#DDBA80", "#EDD2A2"),
  walnut: planks("#8B5A2B", "#7A4E25", "#946336"),
  cream: planks("#EFE6D0", "#E6DAC0", "#F4EDDC"),
  grey: planks("#A3A3A3", "#949494", "#B0B0B0"),
  // The Garden's parquet, soft enough not to fight the lane.
  parquet: "repeating-conic-gradient(#B9844E 0 25%,#C99A5E 0 50%) 0 0/40px 40px",
  herringbone:
    "linear-gradient(45deg,rgba(0,0,0,.14) 25%,transparent 25% 75%,rgba(0,0,0,.14) 75%) 0 0/22px 22px,linear-gradient(-45deg,rgba(255,255,255,.10) 25%,transparent 25% 75%,rgba(255,255,255,.10) 75%) 0 0/22px 22px,#8A8A8A",
  marble:
    "linear-gradient(115deg,transparent 40%,rgba(120,113,108,.25) 41%,transparent 44%),linear-gradient(35deg,transparent 60%,rgba(120,113,108,.18) 61%,transparent 63%),radial-gradient(ellipse at 30% 20%,rgba(0,0,0,.06),transparent 45%),#F1EFEA",
  asphalt: "radial-gradient(rgba(255,255,255,.07) 1px,transparent 1.5px) 0 0/7px 7px,#27272A",
  ebony: planks("#1C1917", "#141210", "#201C19"),
  neon: "linear-gradient(rgba(34,211,238,.06) 1px,transparent 1px) 0 0/100% 24px,#0B0B1A",
};

/** The lane's paint: its color and second color in the court's pattern. */
function paintOf(style: PaintStyle, paint: string, trim: string): string {
  switch (style) {
    case "gradient":
      return `linear-gradient(180deg,${paint},${trim})`;
    case "stripes":
      return `repeating-linear-gradient(45deg,${paint} 0 9px,${trim} 9px 13px)`;
    case "pinstripes":
      return `repeating-linear-gradient(90deg,${paint} 0 7px,${trim} 7px 8px)`;
    case "checker":
      return `repeating-conic-gradient(${paint} 0 25%,${trim} 0 50%) 0 0/12px 12px`;
    case "honeycomb":
      return `radial-gradient(${trim} 28%,transparent 32%) 0 0/12px 12px,radial-gradient(${trim} 28%,transparent 32%) 6px 6px/12px 12px,${paint}`;
    case "dots":
      return `radial-gradient(${trim} 1.5px,transparent 2px) 0 0/8px 8px,${paint}`;
    case "chevron":
      return `linear-gradient(135deg,${trim} 25%,transparent 25%) -6px 0/12px 12px,linear-gradient(225deg,${trim} 25%,transparent 25%) -6px 0/12px 12px,${paint}`;
    case "rays":
      return `repeating-conic-gradient(from 0deg at 50% 0%,${paint} 0 9deg,${trim} 9deg 18deg)`;
    case "outline":
      return "transparent";
    default:
      return paint;
  }
}

/** Center marks cut from a square (clip-path); the round ones are drawn with a border instead. */
const SHAPES: Partial<Record<CenterShape, string>> = {
  diamond: "polygon(50% 0,100% 50%,50% 100%,0 50%)",
  star: "polygon(50% 0%,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%)",
  hex: "polygon(25% 6%,75% 6%,100% 50%,75% 94%,25% 94%,0 50%)",
  shield: "polygon(50% 0,100% 14%,92% 64%,50% 100%,8% 64%,0 14%)",
  crown: "polygon(0 92%,0 22%,25% 50%,50% 8%,75% 50%,100% 22%,100% 92%)",
  mountain: "polygon(0 90%,30% 30%,44% 55%,64% 10%,100% 90%)",
  flame: "polygon(50% 0,68% 28%,84% 20%,92% 58%,76% 96%,24% 96%,8% 58%,20% 32%,34% 44%)",
};

/** The fill of a center mark: patterned for some. */
function centerFill(court: Court): string {
  const { center, trim, lines } = court;
  if (court.centerShape === "sunburst") return `repeating-conic-gradient(${center} 0 10deg,${trim} 10deg 20deg)`;
  if (court.centerShape === "claw")
    return `repeating-linear-gradient(120deg,${center} 0 16%,${trim} 16% 22%,${center} 22% 30%)`;
  if (court.centerShape === "ball")
    return `linear-gradient(90deg,transparent 47%,${trim} 47% 53%,transparent 53%),linear-gradient(0deg,transparent 47%,${trim} 47% 53%,transparent 53%),radial-gradient(circle at 0 50%,transparent 38%,${trim} 38% 43%,transparent 43%),radial-gradient(circle at 100% 50%,transparent 38%,${trim} 38% 43%,transparent 43%),${center}`;
  if (court.centerShape === "flame") return `linear-gradient(0deg,${center},${trim} 70%,${lines})`;
  return center;
}

/** WCAG contrast between two "#RRGGBB" colors (1 to 21). */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [x, y] = [lum(a), lum(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** The city name's color: the trim if it reads on the band, else the line color, else white or black. */
function apronInk(band: string, trim: string, line: string): string {
  for (const c of [trim, line]) if (/^#[0-9a-f]{6}$/i.test(c) && contrast(c, band) >= 3) return c;
  return light(band) ? "#0A0A0A" : W;
}

/** Whether a "#RRGGBB" color is light enough that white on it won't read. */
function light(hex: string): boolean {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) || 0);
  return 0.299 * r + 0.587 * g + 0.114 * b > 160;
}

// A half court in feet (NBA): 50 wide, 47 from the baseline (top) to the half-court line (bottom).
const W_FT = 50;
const L_FT = 47;
const pctX = (ft: number) => `${(ft / W_FT) * 100}%`;
const pctY = (ft: number) => `${(ft / L_FT) * 100}%`;
// The 3-point line: corners 3 ft in, then the 23.75 ft arc around the rim (5.25 ft from the baseline).
const RIM_Y = 5.25;
const ARC_R = 23.75;
const CORNER_Y = RIM_Y + Math.sqrt(ARC_R ** 2 - 22 ** 2);
const THREE = `M3 0 L3 ${CORNER_Y} A${ARC_R} ${ARC_R} 0 0 0 47 ${CORNER_Y} L47 0`;

/**
 * Just the floor and its markings, filling the nearest positioned box (also
 * the locker's swatches): the city band around the edge, and a half court at
 * its true shape (it never stretches): the baseline at the top with the rim,
 * the lane in the court's pattern, the free-throw circle and the 3-point
 * line, and the half-court line at the bottom through the center mark (left
 * empty: no initials or names on a court). `fit="width"` lays the half court across the full width
 * from the top (a roster on it; a taller box shows more floor below the
 * half-court line); `fit="height"` fits the whole half court in the box (a
 * swatch).
 */
export default function CourtLines({
  court,
  fit = "width",
  tier = 1,
}: {
  court: Court;
  fit?: "width" | "height";
  /** The court's tier: II to IV add a light sweep, glowing lines, then a pulse of light (glints for a court that
   *  already does one); V spotlights crossing the floor. */
  tier?: Tier;
}) {
  const line = court.lines;
  const base = [...(court.shimmer ? (["shimmer"] as const) : []), ...(court.glow ? (["glow"] as const) : [])];
  const effects = tierEffects(COURT_EFFECTS, base, tier);
  const lit = effects.has("glow");
  const glow = lit ? `0 0 6px ${line}, 0 0 2px ${line}` : undefined;
  const lineStyle: CSSProperties = { borderColor: line, boxShadow: glow };
  const shape = SHAPES[court.centerShape];
  const round = !shape;
  const apron = court.apron;
  const stroke = { stroke: line, strokeWidth: 2, fill: "none", vectorEffect: "non-scaling-stroke" as const };
  return (
    <div
      className="pointer-events-none absolute inset-0"
      style={{ background: apron?.color, borderRadius: "inherit" }}
      aria-hidden
    >
      {apron && (
        <span
          className="absolute inset-x-0 top-0 truncate text-center text-3xs font-black uppercase tracking-[0.3em]"
          style={{ color: apronInk(apron.color, court.trim, line), lineHeight: "14px" }}
        >
          {apron.text}
        </span>
      )}
      <div
        className="absolute overflow-hidden"
        style={{
          inset: apron ? "14px 6px 6px" : 0,
          background: FLOORS[court.floor],
          outline: apron ? `2px solid ${line}` : undefined,
          // The boundary follows the card's rounded corners.
          borderRadius: apron ? 10 : "inherit",
        }}
      >
        {/* The half court, at 50:47 whatever the box. */}
        <div
          className={
            fit === "width"
              ? "absolute inset-x-0 top-0 aspect-[50/47]"
              : "absolute inset-y-0 left-1/2 aspect-[50/47] h-full -translate-x-1/2"
          }
        >
          {/* The lane, 16 ft wide to the free-throw line 19 ft out, in the court's pattern. */}
          <div
            className="absolute"
            style={{
              top: 0,
              left: pctX(17),
              width: pctX(16),
              height: pctY(19),
              background: paintOf(court.paintStyle, court.paint, court.trim),
              border: `2px solid ${line}`,
              borderTop: 0,
              boxShadow:
                glow ??
                (court.paintStyle === "outline" ? `inset 0 0 0 3px ${court.trim}` : `inset 0 0 0 2px ${court.trim}`),
            }}
          />
          <svg
            className="absolute inset-0 h-full w-full overflow-visible"
            viewBox={`0 0 ${W_FT} ${L_FT}`}
            preserveAspectRatio="none"
            style={lit ? { filter: `drop-shadow(0 0 3px ${line})` } : undefined}
          >
            <path d={THREE} {...stroke} />
            {/* Free-throw circle, the backboard and the rim. */}
            <circle cx={25} cy={19} r={6} {...stroke} />
            <line x1={22} y1={4} x2={28} y2={4} {...stroke} />
            <circle cx={25} cy={RIM_Y} r={0.9} {...stroke} />
            {/* The half-court line along the bottom. */}
            <line x1={0} y1={L_FT} x2={W_FT} y2={L_FT} {...stroke} />
          </svg>
          {/* The center mark, cut by the half-court line: the top half is this end's. */}
          <div
            className="absolute aspect-square w-[24%] max-w-[120px] -translate-x-1/2 -translate-y-1/2"
            style={{ left: "50%", top: "100%" }}
          >
            {round ? (
              <div
                className="flex h-full w-full items-start justify-center rounded-full border-2 font-extrabold"
                style={{
                  ...lineStyle,
                  background: centerFill(court),
                  boxShadow:
                    court.centerShape === "double"
                      ? `inset 0 0 0 4px ${court.center}, inset 0 0 0 6px ${court.trim}`
                      : glow,
                }}
              ></div>
            ) : (
              <>
                {/* The line color behind, the mark 2px in from it: a stroke around a clipped shape. */}
                <div className="absolute inset-0" style={{ background: line, clipPath: shape }} />
                <div
                  className="absolute inset-[3px] flex items-start justify-center font-extrabold"
                  style={{ background: centerFill(court), clipPath: shape }}
                />
              </>
            )}
          </div>
        </div>
        {effects.has("pulse") && (
          <div className="cosmetic-pulse-in absolute inset-0" style={{ ["--cosmetic-glow" as string]: line }} />
        )}
        {effects.has("shimmer") && (
          <div className="absolute inset-0 overflow-hidden">
            <div className="cosmetic-sweep absolute inset-y-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/25 to-transparent" />
          </div>
        )}
        {effects.has("glints") && <Glints size={10} />}
        {effects.has("spotlight") && <Spotlights />}
      </div>
    </div>
  );
}

const W = "#FFFFFF";
