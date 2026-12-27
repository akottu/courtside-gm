import type { CourtHonors as CourtHonorsData } from "@/domain/progression/courtStyles";
import { L_FT, W_FT } from "@/domain/progression/courtPaint";

/** Honors on the floor, eight to a row, from just above the half-court line upward. */
const ROW = 8;
const STEP = 1.85;
/** A pennant (a Finals lost), about 1.4 ft tall, centered on 0,0. */
const PENNANT = "-0.6,-0.65 0.75,0 -0.6,0.65";
/** A trophy (a championship). */
const TROPHY =
  "M-0.55 -0.7 H0.55 L0.4 0.05 Q0.35 0.3 0.1 0.35 V0.5 H0.35 V0.7 H-0.35 V0.5 H-0.1 V0.35 Q-0.35 0.3 -0.4 0.05 Z";

/** A star (an NBA Cup), centered on 0,0, about 1.4 ft across. */
const STAR = "0,-0.7 0.17,-0.24 0.67,-0.22 0.28,0.08 0.42,0.57 0,0.28 -0.42,0.57 -0.28,0.08 -0.67,-0.22 -0.17,-0.24";
/** A retired-number banner, centered on 0,0: 1.2 ft wide, 1.8 tall, a swallowtail at the foot. */
const BANNER = "-0.6,-0.9 0.6,-0.9 0.6,0.9 0,0.55 -0.6,0.9";

/**
 * The team's honors on the floor, eight to a row from just above the half-court line upward. Bottom left: a
 * trophy per championship, then a star per NBA Cup, then a pennant per Finals lost (a conference title without the
 * ring). Bottom right, opposite: a banner per retired number, each with a thin stripe across it.
 */
export default function CourtHonors({
  honors,
  ink,
  stripe,
}: {
  honors: CourtHonorsData;
  /** Their color (courtPaint honorInk), and the floor's, for the stripe across each banner. */
  ink: string;
  stripe: string;
}) {
  const left = [
    ...Array<"title">(honors.titles).fill("title"),
    ...Array<"cup">(honors.cups).fill("cup"),
    ...Array<"pennant">(honors.finalsLost).fill("pennant"),
  ];
  return (
    <>
      {left.map((kind, i) => {
        const x = 1.6 + (i % ROW) * STEP;
        const y = L_FT - 1.5 - Math.floor(i / ROW) * STEP;
        const at = `translate(${x} ${y})`;
        // A trophy per championship; a star per NBA Cup.
        if (kind === "title") return <path key={i} d={TROPHY} transform={at} fill={ink} />;
        return <polygon key={i} points={kind === "cup" ? STAR : PENNANT} transform={at} fill={ink} />;
      })}
      {Array.from({ length: honors.retired }, (_, i) => {
        const x = W_FT - 1.6 - (i % ROW) * STEP;
        const y = L_FT - 1.7 - Math.floor(i / ROW) * 2.3;
        return (
          <g key={`b${i}`} transform={`translate(${x} ${y})`}>
            <polygon points={BANNER} fill={ink} />
            <rect x={-0.6} y={-0.6} width={1.2} height={0.14} fill={stripe} />
          </g>
        );
      })}
    </>
  );
}
