import type { CSSProperties } from "react";
import type { CenterShape, Court, Floor, PaintStyle } from "@/domain/progression/premiumCosmetics";
import { courtTierShow, type Tier } from "@/domain/progression/cosmeticTiers";
import { STORIES } from "./courtStories/stories";
import CourtConfetti from "./CourtConfetti";
import CourtTierFx from "./CourtTierFx";
import TierTrim from "./TierTrim";
import Spotlights from "./Spotlights";

/**
 * Every floor pattern is centered on the court, so whatever's cut off at one sideline is cut off the same at the
 * other: each layer is one tile, placed at 50% and repeated out to both sides.
 */
const tile = (image: string, size: string, at = "50% 0") => `${image} ${at}/${size}`;

/** Boards run end to end, three shades across, with a seam every few feet; the middle board on the center line. */
const planks = (a: string, b: string, c: string) =>
  [
    tile("linear-gradient(0deg,transparent 0 63px,rgba(0,0,0,.10) 63px 64px)", "100% 64px"),
    tile(`linear-gradient(90deg,${a} 0 18px,${b} 18px 36px,${c} 36px 54px)`, "54px 100%"),
  ].join(",");

/** Herringbone in two shades over a base. */
const herringbone = (dark: string, light: string, base: string) =>
  [
    tile(`linear-gradient(45deg,${dark} 25%,transparent 25% 75%,${dark} 75%)`, "22px 22px"),
    tile(`linear-gradient(-45deg,${light} 25%,transparent 25% 75%,${light} 75%)`, "22px 22px"),
    base,
  ].join(",");

const FLOORS: Record<Floor, string> = {
  gold: `linear-gradient(115deg,transparent 35%,rgba(255,255,255,.22) 45%,transparent 55%),${planks("#D4A017", "#C9971A", "#E0B02C")}`,
  maple: planks("#C99A5E", "#BD8C50", "#D1A469"),
  blonde: planks("#E6C690", "#DDBA80", "#EDD2A2"),
  walnut: planks("#8B5A2B", "#7A4E25", "#946336"),
  cream: planks("#EFE6D0", "#E6DAC0", "#F4EDDC"),
  grey: planks("#A3A3A3", "#949494", "#B0B0B0"),
  // The Garden's parquet, soft enough not to fight the lane.
  parquet: tile("repeating-conic-gradient(#B9844E 0 25%,#C99A5E 0 50%)", "40px 40px"),
  herringbone: herringbone("rgba(0,0,0,.14)", "rgba(255,255,255,.10)", "#8A8A8A"),
  marble:
    "linear-gradient(115deg,transparent 40%,rgba(120,113,108,.25) 41%,transparent 44%),linear-gradient(35deg,transparent 60%,rgba(120,113,108,.18) 61%,transparent 63%),radial-gradient(ellipse at 30% 20%,rgba(0,0,0,.06),transparent 45%),#F1EFEA",
  asphalt: `${tile("radial-gradient(rgba(255,255,255,.07) 1px,transparent 1.5px)", "7px 7px")},#27272A`,
  ebony: planks("#1C1917", "#141210", "#201C19"),
  neon: "linear-gradient(rgba(34,211,238,.06) 1px,transparent 1px) 0 0/100% 24px,#0B0B1A",
  // Daily Draft: a cream floor scattered with confetti.
  confetti: [
    tile("radial-gradient(circle,#F472B6 1.3px,transparent 1.8px)", "24px 24px"),
    tile("radial-gradient(circle,#38BDF8 1.3px,transparent 1.8px)", "24px 24px", "calc(50% + 12px) 12px"),
    tile("radial-gradient(circle,#FACC15 1.3px,transparent 1.8px)", "24px 24px", "calc(50% + 6px) 18px"),
    tile("radial-gradient(circle,#A78BFA 1.3px,transparent 1.8px)", "24px 24px", "calc(50% - 6px) 6px"),
    "#FBF3E1",
  ].join(","),
  // A park's painted sport court, blue with a fine grain.
  sportcourt: `${tile("radial-gradient(rgba(255,255,255,.06) 1px,transparent 1.5px)", "6px 6px")},#1E4E8C`,
  // Dark boards with fire glowing up through them.
  lava: `radial-gradient(ellipse 45% 35% at 22% 100%,rgba(249,115,22,.55),transparent 70%),radial-gradient(ellipse 45% 35% at 78% 100%,rgba(249,115,22,.55),transparent 70%),linear-gradient(0deg,rgba(220,38,38,.45),transparent 55%),${planks("#1C1917", "#141210", "#201C19")}`,
  // The All-Star glass floor: an LED grid glowing blue.
  led: `${tile("linear-gradient(90deg,rgba(125,211,252,.22) 1px,transparent 1px)", "14px 100%", "calc(50% - 7px) 0")},${tile("linear-gradient(0deg,rgba(125,211,252,.22) 1px,transparent 1px)", "100% 14px")},radial-gradient(ellipse at 50% 35%,#1E3A8A,#0B1026 72%)`,
  // A night sky: stars over deep indigo, mirrored side to side.
  starfield: `${[
    [18, 22],
    [82, 22],
    [30, 60],
    [70, 60],
    [10, 78],
    [90, 78],
    [42, 35],
    [58, 35],
    [24, 92],
    [76, 92],
  ]
    .map(([x, y]) => `radial-gradient(1.2px 1.2px at ${x}% ${y}%,#FFFFFF,transparent)`)
    .join(",")},radial-gradient(ellipse at 50% 0%,#312E81,#05050F 75%)`,
  // Walnut herringbone, an old library's floor.
  walnutHerringbone: herringbone("rgba(0,0,0,.22)", "rgba(255,214,150,.10)", "#6B4423"),
  // White Carrara with gold veins.
  carrara:
    "linear-gradient(118deg,transparent 38%,rgba(212,160,23,.55) 38.6%,transparent 39.6%),linear-gradient(62deg,transparent 60%,rgba(212,160,23,.45) 60.5%,transparent 61.3%),linear-gradient(150deg,transparent 72%,rgba(120,113,108,.22) 72.5%,transparent 74%),linear-gradient(30deg,transparent 20%,rgba(120,113,108,.16) 20.5%,transparent 22%),radial-gradient(ellipse at 50% 30%,#FFFFFF,#E9E4DB)",
};

/** The lane's paint: its color and second color in the court's pattern, centered across the lane. */
function paintOf(style: PaintStyle, paint: string, trim: string): string {
  switch (style) {
    case "gradient":
      return `linear-gradient(180deg,${paint},${trim})`;
    case "stripes":
      return `repeating-linear-gradient(45deg,${paint} 0 9px,${trim} 9px 13px)`;
    case "pinstripes":
      // A stripe down the middle, the rest spaced out from it.
      return `${tile(`linear-gradient(90deg,${paint} 0 3.5px,${trim} 3.5px 4.5px,${paint} 4.5px 8px)`, "8px 100%")},${paint}`;
    case "bars":
      return `${tile(`linear-gradient(90deg,${trim} 0 3px,${paint} 3px 9px,${trim} 9px 12px)`, "12px 100%")},${paint}`;
    case "checker":
      return tile(`repeating-conic-gradient(${paint} 0 25%,${trim} 0 50%)`, "12px 12px");
    case "honeycomb":
      return `${tile(`radial-gradient(${trim} 28%,transparent 32%)`, "12px 12px")},${tile(`radial-gradient(${trim} 28%,transparent 32%)`, "12px 12px", "calc(50% + 6px) 6px")},${paint}`;
    case "dots":
      return `${tile(`radial-gradient(${trim} 1.5px,transparent 2px)`, "8px 8px")},${paint}`;
    case "stars":
      return `${tile(`url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'><polygon points='6,1.5 7.1,4.6 10.4,4.6 7.7,6.5 8.7,9.6 6,7.7 3.3,9.6 4.3,6.5 1.6,4.6 4.9,4.6' fill='${trim}'/></svg>`)}")`, "12px 12px")},${paint}`;
    case "chevron":
      return `${tile(`linear-gradient(135deg,${trim} 25%,transparent 25%)`, "12px 12px", "calc(50% - 6px) 0")},${tile(`linear-gradient(225deg,${trim} 25%,transparent 25%)`, "12px 12px", "calc(50% - 6px) 0")},${paint}`;
    case "rays":
      // The rays fan out from the rim; one runs straight down the middle.
      return `repeating-conic-gradient(from -4.5deg at 50% 0%,${paint} 0 9deg,${trim} 9deg 18deg)`;
    case "veins":
      return `linear-gradient(120deg,transparent 30%,${trim} 31%,transparent 33%),linear-gradient(60deg,transparent 62%,${trim} 63%,transparent 64.5%),linear-gradient(160deg,transparent 75%,rgba(255,255,255,.18) 76%,transparent 78%),${paint}`;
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

/** The city's name across the top of the apron; `glow` lights it up. */
function ApronName({
  text,
  ink,
  className = "",
  glow,
}: {
  text: string;
  ink: string;
  className?: string;
  glow?: boolean;
}) {
  return (
    <span
      className={`absolute inset-x-0 top-0 truncate text-center text-3xs font-black uppercase tracking-[0.3em] ${className}`}
      style={{ color: ink, lineHeight: "14px", textShadow: glow ? `0 0 6px ${ink}, 0 0 12px ${ink}` : undefined }}
      aria-hidden={glow}
    >
      {text}
    </span>
  );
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
// The backboard 4 ft out, and the rim's 18 in across.
const BOARD_Y = 4;
const RIM_R = 0.75;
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
  /** The court's tier: II a mirror shine and the city's name glowing, III LED lines, IV the center mark pulsing,
   *  V spotlights and confetti (COURT_LADDER). A court with a story: spotlights from II, then its story an act at a
   *  time (courtTierShow). */
  tier?: Tier;
}) {
  const line = court.lines;
  // Dark lines glow in a light color (a dark glow is a smudge): the trim if it's light, else white.
  const glowInk = light(line) ? line : light(court.trim) ? court.trim : W;
  const base = [...(court.shimmer ? (["shimmer"] as const) : []), ...(court.glow ? (["glow"] as const) : [])];
  const Story = court.story && STORIES[court.story];
  const { effects, acts } = courtTierShow(!!Story, base, tier);
  // The court's lights (LED lines, the center's pulse): its first light color of trim, lane and lines, else white.
  const accent = [court.trim, court.paint, line].find((c) => /^#[0-9a-f]{6}$/i.test(c) && light(c)) ?? W;
  const lit = effects.has("glow");
  const glow = lit ? `0 0 6px ${glowInk}, 0 0 2px ${glowInk}` : undefined;
  const lineStyle: CSSProperties = { borderColor: line, boxShadow: glow };
  const shape = SHAPES[court.centerShape];
  const round = !shape;
  const apron = court.apron;
  const stroke = { stroke: line, strokeWidth: 2, fill: "none", vectorEffect: "non-scaling-stroke" as const };
  return (
    <div
      className="fx-hold pointer-events-none absolute inset-0"
      style={{ background: apron?.pattern ? `${apron.pattern},${apron.color}` : apron?.color, borderRadius: "inherit" }}
      aria-hidden
    >
      {apron && <ApronName text={apron.text} ink={apronInk(apron.color, court.trim, line)} />}
      {/* Tier II: a glowing copy of the name over it, faded in and out (drawn once, never repainted). */}
      {apron && effects.has("cityGlow") && (
        <ApronName text={apron.text} ink={apronInk(apron.color, court.trim, line)} className="court-city-glow" glow />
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
              boxShadow: [
                glow,
                court.paintStyle === "outline" ? `inset 0 0 0 3px ${court.trim}` : `inset 0 0 0 2px ${court.trim}`,
              ]
                .filter(Boolean)
                .join(","),
            }}
          />
          <svg
            className="absolute inset-0 h-full w-full overflow-visible"
            viewBox={`0 0 ${W_FT} ${L_FT}`}
            preserveAspectRatio="none"
            style={lit ? { filter: `drop-shadow(0 0 3px ${glowInk})` } : undefined}
          >
            <path d={THREE} {...stroke} />
            {/* Free-throw circle, then the hoop: the backboard, and a thin orange rim hung from it by a short neck. */}
            <circle cx={25} cy={19} r={6} {...stroke} />
            <line
              x1={22}
              y1={BOARD_Y}
              x2={28}
              y2={BOARD_Y}
              {...stroke}
              stroke={hoopInk(line, court.paint, court.trim)}
              strokeWidth={1.25}
            />
            <rect x={24.8} y={BOARD_Y} width={0.4} height={RIM_Y - RIM_R - BOARD_Y} fill={RIM} />
            <circle cx={25} cy={RIM_Y} r={RIM_R} {...stroke} stroke={RIM} strokeWidth={1.25} />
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
          <CourtTierFx effects={effects} paint={court.paint} accent={accent} three={THREE} />
        </div>
        {effects.has("shimmer") && (
          <div className="absolute inset-0 overflow-hidden">
            {/* A polished floor: a still gloss, and a light sweeping across it. */}
            <div
              className="absolute inset-0"
              style={{
                background:
                  "linear-gradient(115deg,transparent 28%,rgba(255,255,255,.16) 42%,rgba(255,255,255,.05) 50%,transparent 62%)",
              }}
            />
            <div className="cosmetic-sweep absolute inset-y-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/25 to-transparent" />
          </div>
        )}
        {effects.has("spotlight") && <Spotlights />}
        {effects.has("confetti") && <CourtConfetti colors={confettiColors(court, accent)} />}
        {Story && acts > 0 && <Story acts={acts as 1 | 2 | 3} />}
      </div>
      {/* From tier II, a metal edge round the whole court: its tier at a glance. */}
      <TierTrim tier={tier} />
    </div>
  );
}

const W = "#FFFFFF";

/** Confetti in the court's own colors, each once, with white. */
function confettiColors(court: Court, accent: string): string[] {
  const colors = [court.paint, accent, court.trim, court.center, court.apron?.color, W];
  return Array.from(new Set(colors.filter((c): c is string => !!c && /^#[0-9a-f]{6}$/i.test(c))));
}
const RIM = "#F97316";

/** The backboard's color: the lines if they show on the lane, else the trim, else white. */
function hoopInk(line: string, paint: string, trim: string): string {
  const hex = (c: string) => /^#[0-9a-f]{6}$/i.test(c);
  for (const c of [line, trim]) if (hex(c) && hex(paint) && contrast(c, paint) >= 2) return c;
  return W;
}
