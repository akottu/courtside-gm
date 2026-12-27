import type { CourtFloor, CourtLook } from "./courtStyles";

/**
 * How a court (courtStyles) is painted, as CSS and SVG pieces: its floors, a half court's true geometry in feet, and
 * the colors its lines, rim, band lettering and honors take so each shows on what's under it. Pure: drawn by
 * components/ui/CourtArt.
 */

const W = "#FFFFFF";
const K = "#0A0A0A";

const tile = (image: string, size: string, at = "50% 0") => `${image} ${at}/${size}`;
const planks = (a: string, b: string, c: string, across = false) =>
  across
    ? [
        tile("linear-gradient(90deg,transparent 0 63px,rgba(0,0,0,.10) 63px 64px)", "64px 100%"),
        tile(`linear-gradient(0deg,${a} 0 18px,${b} 18px 36px,${c} 36px 54px)`, "100% 54px"),
      ].join(",")
    : [
        tile("linear-gradient(0deg,transparent 0 63px,rgba(0,0,0,.10) 63px 64px)", "100% 64px"),
        tile(`linear-gradient(90deg,${a} 0 18px,${b} 18px 36px,${c} 36px 54px)`, "54px 100%"),
      ].join(",");
/** Herringbone: boards meeting in a V, a seam down the middle of each pair of rows. */
const herringbone = (base: string, seam: string, shade: string) =>
  `${tile(
    `url("data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns='http://www.w3.org/2000/svg' width='16' height='8'>` +
        `<path d='M0 0 L8 4 L8 8 L0 4 Z M8 4 L16 0 L16 4 L8 8 Z' fill='${shade}'/>` +
        `<path d='M0 -4 L8 0 M0 0 L8 4 M0 4 L8 8 M0 8 L8 12 M8 0 L16 -4 M8 4 L16 0 M8 8 L16 4 M8 12 L16 8 M8 0 L8 8' stroke='${seam}' stroke-width='.6' fill='none'/>` +
        `</svg>`,
    )}")`,
    "16px 8px",
  )},${base}`;
/** Parquet: squares of five slats, each square turned from its neighbours. */
const PARQUET = tile(
  `url("data:image/svg+xml,${encodeURIComponent(
    "<svg xmlns='http://www.w3.org/2000/svg' width='30' height='30'>" +
      "<rect width='30' height='30' fill='#C08A52'/>" +
      "<rect width='15' height='15' fill='#CC9A62'/><rect x='15' y='15' width='15' height='15' fill='#CC9A62'/>" +
      "<path d='M0 3 H15 M0 6 H15 M0 9 H15 M0 12 H15 M15 18 H30 M15 21 H30 M15 24 H30 M15 27 H30 " +
      "M18 0 V15 M21 0 V15 M24 0 V15 M27 0 V15 M3 15 V30 M6 15 V30 M9 15 V30 M12 15 V30' stroke='rgba(80,45,10,.28)' stroke-width='.6'/>" +
      "<path d='M15 0 V30 M0 15 H30' stroke='rgba(80,45,10,.45)' stroke-width='.8'/></svg>",
  )}")`,
  "30px 30px",
);
const HEX = `url("data:image/svg+xml,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='24' height='41.6' viewBox='0 0 24 41.6'><path d='M12 0 L24 6.9 L24 20.8 L12 27.7 L0 20.8 L0 6.9 Z M12 27.7 L12 41.6' fill='none' stroke='rgba(90,50,10,.28)' stroke-width='1.2'/></svg>",
)}")`;
/** Plain maple boards (also the plain wood inside the arc on a honeycomb floor). */
export const MAPLE = planks("#C99A5E", "#BD8C50", "#D1A469");

/** A floor's CSS background: its boards (or its paint, or asphalt). */
export function floorCss(look: CourtLook): string {
  const f: CourtFloor = look.floor;
  switch (f) {
    case "maple":
      return MAPLE;
    case "blonde":
      return planks("#E6C690", "#DDBA80", "#EDD2A2");
    case "parquet":
      return PARQUET;
    case "herringbone":
      return herringbone("#A97A47", "rgba(50,25,5,.45)", "rgba(255,230,190,.12)");
    case "greyHerringbone":
      return herringbone("#9C9C9C", "rgba(40,40,40,.35)", "rgba(255,255,255,.12)");
    case "crossGrain":
      return planks("#C99A5E", "#BD8C50", "#D1A469", true);
    case "honeycomb":
      return `${tile(HEX, "24px 41.6px")},${MAPLE}`;
    case "ebony":
      return planks("#1C1917", "#151311", "#221E1A");
    case "asphalt":
      return `${tile("radial-gradient(rgba(255,255,255,.08) 1px,transparent 1.5px)", "6px 6px")},${look.floorColor ?? "#3A3D40"}`;
    case "painted":
      return `${tile("linear-gradient(0deg,transparent 0 63px,rgba(0,0,0,.06) 63px 64px)", "100% 64px")},${look.floorColor ?? "#C99A5E"}`;
  }
}

// A half court in feet: 50 wide, 47 from the baseline (top) to half court (bottom).
export const W_FT = 50;
export const L_FT = 47;
export const pctX = (ft: number) => `${(ft / W_FT) * 100}%`;
export const pctY = (ft: number) => `${(ft / L_FT) * 100}%`;
export const RIM_Y = 5.25;
export const BOARD_Y = 4;
export const RIM_R = 0.75;
const ARC_R = 23.75;
const CORNER_Y = RIM_Y + Math.sqrt(ARC_R ** 2 - 22 ** 2);
export const THREE = `M3 0 L3 ${CORNER_Y} A${ARC_R} ${ARC_R} 0 0 0 47 ${CORNER_Y} L47 0`;
/** The area inside the three-point line as a CSS polygon, for paint with a pattern. */
export const ARC_POLY = (() => {
  const start = Math.atan2(CORNER_Y - RIM_Y, -22);
  const end = Math.atan2(CORNER_Y - RIM_Y, 22);
  const pts: string[] = [`${pctX(3)} 0%`];
  for (let i = 0; i <= 32; i++) {
    const a = start + ((end - start) * i) / 32;
    pts.push(`${pctX(25 + ARC_R * Math.cos(a))} ${pctY(RIM_Y + ARC_R * Math.sin(a))}`);
  }
  pts.push(`${pctX(47)} 0%`);
  return `polygon(${pts.join(",")})`;
})();
export const RIM = "#F97316";

/** WCAG contrast between two "#RRGGBB" colors (1 to 21). */
export function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, b2] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b2;
  };
  const [x, y] = [lum(a), lum(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** The band's lettering: its own color where it stands out (4.5:1), else white, or near-black on a light band. */
export function bandInk(ink: string, band: string): string {
  if (contrast(ink, band) >= 4.5) return ink;
  return contrast(W, band) >= contrast(K, band) ? W : K;
}

/** The honors' color: the first of the court's own colors that stands out on its floor, else white or black. */
export function honorInk(look: CourtLook, floor: string): string {
  const own = [look.keyEdge, firstHex(look.key, ""), look.apron.color, look.apron.ink, look.centerRing, look.center];
  for (const c of own) if (c && /^#[0-9a-f]{6}$/i.test(c) && contrast(c, floor) >= 2.5) return c;
  return contrast(W, floor) >= contrast(K, floor) ? W : K;
}

/** Hue (0–360), saturation and lightness (0–1) of "#RRGGBB". */
function hsl(hex: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h =
    max === r ? ((g - b) / d + (g < b ? 6 : 0)) * 60 : max === g ? ((b - r) / d + 2) * 60 : ((r - g) / d + 4) * 60;
  return [h, s, l];
}

/** The rim's color: orange, unless the paint under it is a red, orange or yellow it would vanish into; then
 *  white or black, whichever shows more. */
export function rimOn(under: string | undefined): string {
  if (!under) return RIM;
  const [h, s, l] = hsl(under);
  const warm = (h >= 330 || h <= 62) && s >= 0.4 && l >= 0.2 && l <= 0.85;
  if (!warm) return RIM;
  return contrast(W, under) >= contrast(K, under) ? W : K;
}

/** Nine dashes for the free-throw circle's half inside the lane, spaced evenly so they mirror about the middle. */
export const FT_DASHES = (() => {
  const n = 9;
  const d = Math.PI / (2 * n - 1);
  return Array.from({ length: n }, (_, i) => {
    const a0 = Math.PI + i * 2 * d;
    const a1 = a0 + d;
    const p = (a: number) => `${(25 + 6 * Math.cos(a)).toFixed(3)} ${(19 + 6 * Math.sin(a)).toFixed(3)}`;
    return `M${p(a0)} A6 6 0 0 1 ${p(a1)}`;
  }).join(" ");
})();

/** A floor's main color, to check the lines against. */
export function floorBase(look: CourtLook): string {
  switch (look.floor) {
    case "painted":
      return firstHex(look.floorColor ?? "", "#C99A5E");
    case "asphalt":
      return look.floorColor ?? "#3A3D40";
    case "ebony":
      return "#1C1917";
    case "greyHerringbone":
      return "#9C9C9C";
    case "herringbone":
      return "#A97A47";
    case "blonde":
      return "#E6C690";
    default:
      return "#C99A5E";
  }
}

/** The first "#RRGGBB" in a color or CSS background (a gradient's first color). */
export const firstHex = (css: string, fallback: string) => css.match(/#[0-9a-f]{6}/i)?.[0] ?? fallback;

/** A line that shows on what's under it: the court's line color if it stands out (2.2:1), else white or black. */
export function inkOn(line: string, under: string): string {
  if (contrast(line, under) >= 2.2) return line;
  return contrast(W, under) >= contrast(K, under) ? W : K;
}
