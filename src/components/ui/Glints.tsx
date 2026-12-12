/** Where a glint sits, in % of the box, and its delay (s). */
export type GlintSpot = [x: number, y: number, delay: number];

const SPOTS: GlintSpot[] = [
  [18, 30, 0],
  [72, 22, 0.6],
  [40, 70, 1.2],
  [86, 66, 1.8],
];

/** A four-point star in a 2x2 box centered on 0. */
const STAR = "M0,-1 L0.22,-0.22 L1,0 L0.22,0.22 L0,1 L-0.22,0.22 L-1,0 L-0.22,-0.22 Z";

/**
 * Little four-point stars twinkling in turn over the nearest positioned parent:
 * tier IV of a ring, court or banner (src/domain/progression/cosmeticTiers).
 */
export default function Glints({
  size = 8,
  spots = SPOTS,
  className = "",
}: {
  size?: number;
  spots?: GlintSpot[];
  className?: string;
}) {
  return (
    <span className={`pointer-events-none absolute inset-0 ${className}`} aria-hidden>
      {spots.map(([x, y, delay]) => (
        <svg
          key={`${x}-${y}`}
          viewBox="-1 -1 2 2"
          width={size}
          height={size}
          className="cosmetic-glint absolute"
          style={{
            left: `${x}%`,
            top: `${y}%`,
            marginLeft: -size / 2,
            marginTop: -size / 2,
            animationDelay: `${delay}s`,
          }}
        >
          <path d={STAR} fill="#FFFFFF" />
        </svg>
      ))}
    </span>
  );
}
