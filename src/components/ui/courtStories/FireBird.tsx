import type { CSSProperties } from "react";
import type { Cycle } from "./storyKit";

/**
 * A bird of fire in flight, side on, facing right, about 110 long around (0, 0): a slim body and head with a
 * crest, two wings of long flame feathers beating out of step (the far one darker), and a tail of long streamers,
 * every edge ragged with flame (a still texture: the wings and the flight are what move, each wing beating
 * outside its filter so the filter is drawn once). `wings` are its wingbeats (WINGBEAT, WINGBEAT_LATE as the story's little loops). Mirror it with a negative x scale to fly left. Its gradient and
 * filter ids are shared by every bird on the page.
 */

/** A feather: from the root (x, y) out to a tip `len` away at `angle` degrees (0 = right, 90 = up), `w` wide. */
function feather(x: number, y: number, angle: number, len: number, w: number): string {
  const a = (angle * Math.PI) / 180;
  const [ux, uy] = [Math.cos(a), -Math.sin(a)];
  const [nx, ny] = [-uy, ux];
  const tx = x + ux * len;
  const ty = y + uy * len;
  const m = (f: number) => [x + ux * len * f, y + uy * len * f];
  const [m1x, m1y] = m(0.35);
  const [m2x, m2y] = m(0.75);
  const p = (n: number) => n.toFixed(2);
  return `M${p(x)} ${p(y)} C${p(m1x + nx * w)} ${p(m1y + ny * w)} ${p(m2x + nx * w * 0.6)} ${p(m2y + ny * w * 0.6)} ${p(tx)} ${p(ty)} C${p(m2x - nx * w * 0.35)} ${p(m2y - ny * w * 0.35)} ${p(m1x - nx * w * 0.5)} ${p(m1y - ny * w * 0.5)} ${p(x)} ${p(y)} Z`;
}

/** A wing's feathers, fanned back and up from the shoulder: [angle, length, width]. */
const WING: [number, number, number][] = [
  [100, 30, 5],
  [112, 36, 5.5],
  [124, 40, 5.5],
  [136, 40, 5],
  [148, 36, 4.6],
  [160, 30, 4],
  [172, 22, 3.4],
];
/** The tail's streamers, trailing back from the rump: [angle, length, width]. */
const TAIL: [number, number, number][] = [
  [172, 46, 3.4],
  [180, 58, 3.8],
  [188, 50, 3.4],
  [195, 38, 3],
  [166, 34, 2.8],
];

/** A wingbeat: down and back up. */
export const WINGBEAT: Cycle = [
  [0, "transform:scaleY(1)"],
  [0.5, "transform:scaleY(-.55)"],
  [1, "transform:scaleY(1)"],
];
/** The far wing's, a little behind. */
export const WINGBEAT_LATE: Cycle = [
  [0, "transform:scaleY(.9)"],
  [0.35, "transform:scaleY(-.55)"],
  [0.85, "transform:scaleY(1)"],
  [1, "transform:scaleY(.9)"],
];

export default function FireBird({ wings }: { wings: { near: CSSProperties; far: CSSProperties } }) {
  const beat = (wing: CSSProperties): CSSProperties => ({
    transformBox: "fill-box",
    transformOrigin: "100% 100%",
    ...wing,
  });
  return (
    <g>
      <defs>
        <radialGradient
          id="fb-hot"
          cx="0"
          cy="0"
          r="1"
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(6 -1) scale(62)"
        >
          <stop offset="0" stopColor="#FFFBEA" />
          <stop offset=".2" stopColor="#FFE08A" />
          <stop offset=".45" stopColor="#FF9F1C" />
          <stop offset=".75" stopColor="#F2501D" stopOpacity=".85" />
          <stop offset="1" stopColor="#9F1239" stopOpacity="0" />
        </radialGradient>
        <radialGradient
          id="fb-far"
          cx="0"
          cy="0"
          r="1"
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(6 -1) scale(54)"
        >
          <stop offset="0" stopColor="#FFC24D" />
          <stop offset=".45" stopColor="#E8590C" />
          <stop offset="1" stopColor="#7F1D1D" stopOpacity="0" />
        </radialGradient>
        <filter id="fb-flare" x="-30%" y="-60%" width="160%" height="220%" primitiveUnits="userSpaceOnUse">
          <feTurbulence type="fractalNoise" baseFrequency="0.22 0.32" numOctaves="2" seed="5" result="n" />
          <feOffset in="n" dx="0" result="m" />
          <feDisplacementMap
            in="SourceGraphic"
            in2="m"
            scale="3"
            xChannelSelector="R"
            yChannelSelector="G"
            result="d"
          />
          <feGaussianBlur in="d" stdDeviation="1.3" result="glow" />
          <feGaussianBlur in="d" stdDeviation=".25" result="soft" />
          <feMerge>
            <feMergeNode in="glow" />
            <feMergeNode in="soft" />
          </feMerge>
        </filter>
      </defs>
      {/* The far wing, a beat behind. */}
      <g style={beat(wings.far)}>
        <g filter="url(#fb-flare)">
          {WING.map(([a, l, w], i) => (
            <path key={i} d={feather(2, -2.5, a - 6, l * 0.85, w * 0.85)} fill="url(#fb-far)" />
          ))}
        </g>
      </g>
      <g filter="url(#fb-flare)">
        {/* The tail. */}
        {TAIL.map(([a, l, w], i) => (
          <path key={i} d={feather(-10, 0.5, a, l, w)} fill="url(#fb-hot)" />
        ))}
        {/* Body, neck and head, with a crest. */}
        <path
          d="M-12 1 C-8 -4 6 -6 14 -4 C18 -3 20 -6 22 -7 C25 -8 27 -6 26 -4 C25 -2 21 -1 18 1 C10 4 -4 5 -12 1 Z"
          fill="url(#fb-hot)"
        />
        <path d={feather(22.5, -7, 150, 9, 1.4)} fill="#FFE08A" />
        <path d={feather(23, -7.4, 138, 7, 1.2)} fill="#FFD23F" />
        <path d="M26 -5.6 L30 -4.4 L25.8 -3.6 Z" fill="#FF8A1F" />
        <circle cx={23.6} cy={-5.6} r={0.6} fill="#7C2D12" />
      </g>
      {/* The near wing. */}
      <g style={beat(wings.near)}>
        <g filter="url(#fb-flare)">
          {WING.map(([a, l, w], i) => (
            <path key={i} d={feather(4, -1.5, a, l, w)} fill="url(#fb-hot)" />
          ))}
        </g>
      </g>
    </g>
  );
}
