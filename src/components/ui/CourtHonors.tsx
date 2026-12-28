import type { CourtHonors as CourtHonorsData } from "@/domain/progression/courtStyles";
import { L_FT, W_FT } from "@/domain/progression/courtPaint";
import { JERSEY_PATH } from "@/domain/players/jerseyColors";

/** Honors on the floor, eight to a row, from just above the half-court line upward. */
const ROW = 8;
const STEP = 1.85;
/** A trophy (a championship). */
const TROPHY =
  "M-0.55 -0.7 H0.55 L0.4 0.05 Q0.35 0.3 0.1 0.35 V0.5 H0.35 V0.7 H-0.35 V0.5 H-0.1 V0.35 Q-0.35 0.3 -0.4 0.05 Z";

/** A star (an NBA Cup), centered on 0,0, about 1.4 ft across. */
const STAR = "0,-0.7 0.17,-0.24 0.67,-0.22 0.28,0.08 0.42,0.57 0,0.28 -0.42,0.57 -0.28,0.08 -0.67,-0.22 -0.17,-0.24";
/** A banner (a Finals lost: a conference title without the ring), centered on 0,0: 1 ft wide, 1.4 tall, a
 *  swallowtail at the foot and a thin stripe across. */
const BANNER = "-0.5,-0.7 0.5,-0.7 0.5,0.7 0,0.42 -0.5,0.7";
/** A mini jersey (a retired number), 1.2 ft wide and 1.6 tall, centered on 0,0: the jersey art's outline (60 by 80
 *  around 50,52) scaled down. */
const MINI_JERSEY = "scale(0.02) translate(-50 -52)";

/**
 * The team's honors on the floor, eight to a row from just above the half-court line upward. Bottom left: a
 * trophy per championship, then a star per NBA Cup, then a banner per Finals lost (a conference title without the
 * ring), each with a thin stripe across it. Bottom right, opposite: a mini jersey per retired number.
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
    ...Array<"banner">(honors.finalsLost).fill("banner"),
  ];
  return (
    <>
      {left.map((kind, i) => {
        const x = 1.6 + (i % ROW) * STEP;
        const y = L_FT - 1.5 - Math.floor(i / ROW) * STEP;
        const at = `translate(${x} ${y})`;
        // A trophy per championship; a star per NBA Cup; a striped banner per Finals lost.
        if (kind === "title") return <path key={i} d={TROPHY} transform={at} fill={ink} />;
        if (kind === "cup") return <polygon key={i} points={STAR} transform={at} fill={ink} />;
        return (
          <g key={i} transform={at}>
            <polygon points={BANNER} fill={ink} />
            <rect x={-0.5} y={-0.45} width={1} height={0.12} fill={stripe} />
          </g>
        );
      })}
      {Array.from({ length: honors.retired }, (_, i) => {
        const x = W_FT - 1.6 - (i % ROW) * STEP;
        const y = L_FT - 1.7 - Math.floor(i / ROW) * 2.3;
        return (
          <g key={`j${i}`} transform={`translate(${x} ${y})`}>
            <g transform={MINI_JERSEY}>
              <path d={JERSEY_PATH} fill={ink} />
              {/* The trim round the neck and armholes, in the floor's color. */}
              <path
                d="M41 17 Q50 32 59 17 M35 13 Q35 32 24 37 M65 13 Q65 32 76 37"
                fill="none"
                stroke={stripe}
                strokeWidth={5}
                strokeLinecap="round"
              />
            </g>
          </g>
        );
      })}
    </>
  );
}
