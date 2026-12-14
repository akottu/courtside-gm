/**
 * Each current team's jersey has one signature detail on top of its colors,
 * so 30 teams in a handful of shared colors (eight reds, six navies) still
 * read as 30 different jerseys at 32px. Details are simple shapes only
 * (stripes, panels, bands, fades): pictures don't survive the small sizes.
 * Nothing is drawn through the number's area unless the number is outlined.
 *
 * Shapes are in the jersey's own 100x100 box (JERSEY_PATH) and are clipped to
 * the jersey by whoever draws them.
 */

export type JerseyDetail =
  /** The classics: no detail at all, on purpose. */
  | { kind: "plain" }
  | { kind: "pinstripes"; color: string }
  /** Wide panels down both sides, with an optional thin line on their inner edge. */
  | { kind: "sidePanels"; color: string; line?: string; jagged?: boolean; narrow?: boolean }
  /** Two thin stripes down each side: outer then inner color. */
  | { kind: "sideStripes"; outer: string; inner: string }
  | { kind: "fiestaStripes"; colors: [string, string, string] }
  | { kind: "shoulders"; color: string }
  /** A band across the chest above the number, with a row of stars. */
  | { kind: "starBand"; band: string; stars: string }
  | { kind: "rainbowBand"; colors: string[] }
  | { kind: "chestV"; color: string }
  | { kind: "split"; color: string }
  | { kind: "lightning"; color: string }
  /** A sash over the left shoulder: a wide stripe and a thin one. */
  | { kind: "shoulderSash"; wide: string; thin: string }
  /** The body fades top to bottom, with an optional skyline along the hem. */
  | {
      kind: "fade";
      from: string;
      to: string;
      /** Along the hem: mountain peaks, pine trees, or flames (with an inner flame color). */
      hem?: { kind: "peaks" | "trees"; color: string } | { kind: "flames"; color: string; inner: string };
    }
  /** The '90s Suns: a sun low on the left with streaks trailing it across the hem. */
  | { kind: "sunStreak"; sun: string; streak: string }
  /** Digital: steps of small squares down both sides, thinning toward the middle (the Goon Squad). */
  | { kind: "pixels"; color: string }
  /** Monster fangs: a row hanging across the chest and a row up from the hem (the Monstars). */
  | { kind: "spikes"; color: string }
  /** Stripes up the wearer's right side only (The Floridians, 1970-72). */
  | { kind: "rightStripes"; colors: string[] };

export interface JerseyShape {
  d: string;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  opacity?: number;
}

export interface JerseyArt {
  /** A top-to-bottom fade painted over the body first (offsets 0 to 1). */
  fade?: { from: string; to: string; start: number; end: number };
  shapes: JerseyShape[];
  /** The two thin side lines every jersey had before details (teams with no detail keep them). */
  sideLines: boolean;
}

const rect = (x: number, y: number, w: number, h: number) => `M${x} ${y} H${x + w} V${y + h} H${x} Z`;
const dot = (cx: number, cy: number, r: number) =>
  `M${cx - r} ${cy} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0`;

/** A panel down one side whose inner edge is toothed (the '90s Raptors). */
function jaggedPanel(edge: number, width: number, towardsCenter: 1 | -1): string {
  const points: string[] = [];
  for (let y = 34, k = 0; y <= 100; y += 6, k++)
    points.push(`L${edge + towardsCenter * (width + (k % 2 ? 4 : 0))} ${y}`);
  return `M${edge} 34 ${points.join(" ")} L${edge} 100 Z`;
}

const PEAKS = "M0 100 V84 L12 70 L22 80 L36 62 L50 78 L64 64 L76 78 L88 68 L100 82 V100 Z";
/** Flame tongues rising from the hem, tallest in the middle of each: drawn as curves so they read as fire, not peaks. */
const flames = (scale: number) => {
  // The jersey's hem is near 90, so the tongues rise well above it.
  const tongues = [6, 20, 34, 48, 62, 76].map((x, k) => {
    const h = (k % 2 ? 30 : 40) * scale;
    return `C${x} ${100 - h * 0.6} ${x + 9} ${100 - h * 0.55} ${x + 5} ${100 - h} C${x + 13} ${100 - h * 0.6} ${x + 14} ${100 - h * 0.3} ${x + 14} 100`;
  });
  return `M6 100 ${tongues.join(" ")} L100 100 L100 100 L0 100 Z`;
};
const tree = (x: number) =>
  `M${x} 100 L${x} 92 L${x - 6} 92 L${x + 1} 80 L${x - 4} 80 L${x + 2} 70 L${x + 8} 80 L${x + 3} 80 L${x + 10} 92 L${x + 4} 92 L${x + 4} 100 Z`;

/** The shapes that draw a detail (none for a jersey without one). */
export function jerseyArt(detail: JerseyDetail | undefined): JerseyArt {
  if (!detail) return { shapes: [], sideLines: true };
  const art = (shapes: JerseyShape[], fade?: JerseyArt["fade"]): JerseyArt => ({ shapes, fade, sideLines: false });
  switch (detail.kind) {
    case "plain":
      return art([]);
    case "pinstripes": {
      const shapes: JerseyShape[] = [];
      for (let x = 22; x < 80; x += 7)
        shapes.push({ d: `M${x} 0 V100`, stroke: detail.color, strokeWidth: 1.5, opacity: 0.85 });
      return art(shapes);
    }
    case "sidePanels": {
      // A narrow panel is a thinner strip down each side (the 2000s side panels). The jersey's edge (x 20) clips the
      // first 6 of either, so a narrow one shows 6 wide and a full one 9.
      const w = detail.narrow ? 12 : 15;
      const shapes: JerseyShape[] = detail.jagged
        ? [
            { d: jaggedPanel(14, 11, 1), fill: detail.color },
            { d: jaggedPanel(86, 11, -1), fill: detail.color },
          ]
        : [
            { d: rect(14, 30, w, 70), fill: detail.color },
            { d: rect(86 - w, 30, w, 70), fill: detail.color },
          ];
      if (detail.line && !detail.jagged)
        shapes.push(
          { d: rect(14 + w, 30, 2, 70), fill: detail.line },
          { d: rect(84 - w, 30, 2, 70), fill: detail.line },
        );
      return art(shapes);
    }
    case "sideStripes":
      return art(
        (
          [
            [22, detail.outer],
            [27, detail.inner],
            [70, detail.inner],
            [75, detail.outer],
          ] as const
        ).map(([x, fill]) => ({ d: rect(x, 30, 3, 70), fill })),
      );
    case "fiestaStripes": {
      const [a, b, c] = detail.colors;
      return art(
        (
          [
            [20, a],
            [23, b],
            [26, c],
            [71, c],
            [74, b],
            [77, a],
          ] as const
        ).map(([x, fill]) => ({ d: rect(x, 30, 2.6, 70), fill })),
      );
    }
    case "shoulders":
      return art([{ d: "M0 0 H100 V38 Q50 31 0 38 Z", fill: detail.color }]);
    case "starBand":
      return art([
        { d: rect(0, 32, 100, 10), fill: detail.band },
        ...[30, 40, 50, 60, 70].map((x) => ({ d: dot(x, 37, 1.7), fill: detail.stars })),
      ]);
    case "rainbowBand":
      return art(detail.colors.map((fill, k) => ({ d: rect(0, 31 + k * 3, 100, 3), fill })));
    case "chestV":
      return art([{ d: "M14 26 L50 40 L86 26 L86 32 L50 46 L14 32 Z", fill: detail.color }]);
    case "split":
      return art([{ d: rect(50, 0, 50, 100), fill: detail.color }]);
    case "lightning":
      return art(
        (
          [
            [22, 1],
            [78, -1],
          ] as const
        ).map(([a, b]) => ({
          d: `M${a} 32 L${a + b * 8} 52 L${a - b * 2} 56 L${a + b * 7} 92`,
          stroke: detail.color,
          strokeWidth: 4.5,
        })),
      );
    case "shoulderSash":
      return art([
        { d: "M26 14 L36 14 L84 40 L84 48 Z", fill: detail.wide },
        { d: "M24 20 L26 14 L84 48 L84 53 Z", fill: detail.thin },
      ]);
    case "pixels": {
      // Columns of squares, densest at the edge: each column is shorter the nearer it is to the middle.
      const shapes: JerseyShape[] = [];
      for (const [x, rows] of [
        [20, 13],
        [25, 9],
        [30, 5],
      ] as const)
        for (let r = 0; r < rows; r++) {
          const y = 96 - r * 5;
          shapes.push(
            { d: rect(x, y - 4, 4, 4), fill: detail.color },
            { d: rect(100 - x - 4, y - 4, 4, 4), fill: detail.color },
          );
        }
      return art(shapes);
    }
    case "rightStripes":
      // The wearer's right is the viewer's left.
      return art(detail.colors.map((fill, k) => ({ d: rect(21 + k * 5, 30, 4, 70), fill })));
    case "spikes":
      return art([
        // A row of fangs hanging across the chest, above the number.
        {
          d: `M14 31 ${[14, 24, 34, 44, 54, 64, 74].map((x) => `L${x + 5} 43 L${x + 10} 31`).join(" ")} L86 31 L86 27 L14 27 Z`,
          fill: detail.color,
        },
        // Bigger fangs up from the hem.
        {
          d: `M14 100 ${[14, 26, 38, 50, 62, 74].map((x) => `L${x + 6} 74 L${x + 12} 100`).join(" ")} Z`,
          fill: detail.color,
        },
      ]);
    case "sunStreak":
      return art([
        { d: dot(25, 84, 7), fill: detail.sun },
        ...[79, 84, 89].map((y, k) => ({ d: rect(34 + k * 4, y - 1.2, 56 - k * 8, 2.4), fill: detail.streak })),
      ]);
    case "fade": {
      const hem = detail.hem;
      const shapes: JerseyShape[] = !hem
        ? []
        : hem.kind === "peaks"
          ? [{ d: PEAKS, fill: hem.color }]
          : hem.kind === "flames"
            ? [
                { d: flames(1), fill: hem.color },
                { d: flames(0.55), fill: hem.inner },
              ]
            : // Five trees, the middle one on the jersey's centre line and the outside two cut off by its sides.
              [24, 37, 50, 63, 76].map((center) => ({ d: tree(center - 2), fill: hem.color }));
      return art(shapes, { from: detail.from, to: detail.to, start: hem ? 0.1 : 0.15, end: hem ? 0.75 : 0.95 });
    }
  }
}
