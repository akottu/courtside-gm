import type { CSSProperties } from "react";
import StoryStage from "./StoryStage";
import {
  type Acts,
  ON,
  OFF,
  along,
  animations,
  curve,
  rand,
  timing,
  type Cycle,
  drawnPieces,
  STILL_BEFORE,
} from "./storyKit";
import Drawn from "./Drawn";

/** A coin spinning. */
const SPIN: Cycle = [
  [0, "transform:scaleX(1)"],
  [0.5, "transform:scaleX(.15)"],
  [1, "transform:scaleX(1)"],
];
/** A glint winking on (held stops so winks start all through the turn). */
const WINK: Cycle = [
  [0, "opacity:0"],
  [0.2, "opacity:0"],
  [0.4, "opacity:0"],
  [0.6, "opacity:0"],
  [0.8, "opacity:0"],
  [0.88, "opacity:1"],
  [1, "opacity:0"],
];

/**
 * Gold Rush's story, an act at a time (tiers III to V), every act ending with a giant rainbow sweeping across close to
 * the camera, a leprechaun riding it with his pot of gold:
 * 1. Just the rainbow.
 * 2. Gold coins come flying onto the court from every side and land all over it, glinting. Then the rainbow.
 * 3. Then rainbows reach down to the court, leprechauns slide down them, sweep the coins into their pots and ride
 *    back up with them. Then the rainbow: they're off.
 */

const BANDS = ["#E53935", "#FB8C00", "#FDD835", "#43A047", "#1E88E5", "#3949AB", "#8E24AA"];

/** Where each coin lands, and which leprechaun gathers it. */
const COINS = Array.from({ length: 21 }, (_, i) => {
  const who = i % 3;
  const [cx, cy] = (
    [
      [24, 60],
      [52, 72],
      [78, 56],
    ] as const
  )[who];
  return {
    x: cx + (rand(i, 1) - 0.5) * 22,
    y: cy + (rand(i, 2) - 0.5) * 14,
    who,
    from: [rand(i, 3) < 0.5 ? -10 : 110, 10 + rand(i, 4) * 60] as [number, number],
  };
});
/** The small rainbows' feet (where a leprechaun lands) and tops (off the top of the court). */
const LANDINGS: { foot: [number, number]; top: [number, number]; bend: [number, number] }[] = [
  { foot: [30, 64], top: [-6, -14], bend: [2, 30] },
  { foot: [58, 76], top: [44, -16], bend: [70, 26] },
  { foot: [72, 60], top: [108, -12], bend: [96, 30] },
];

export default function GoldRushStory({ acts }: { acts: Acts }) {
  const t = timing(acts, { 1: 1.4, 2: 3.6, 3: 8.4 }, 1.4, 0.6);
  const { track, loop, css } = animations(`gr${acts}`, t);
  const tossAt = (i: number) => 0.3 + i * 0.07;
  const gatherAt = (i: number) => 4.4 + Math.floor(i / 3) * 0.22;

  const coin = (i: number) => {
    const c = COINS[i];
    const land = tossAt(i) + 0.8;
    const apex: [number, number] = [(c.from[0] + c.x) / 2, Math.min(c.from[1], c.y) - 22];
    const path = along(curve(c.from, apex, [c.x, c.y], 6), tossAt(i), land);
    const pot = LANDINGS[c.who].foot;
    const potAt: [number, number] = [pot[0] + 2.6, pot[1] - 3.6];
    const end =
      acts === 3
        ? [
            [gatherAt(i), `${ON};transform:translate(${c.x}px,${c.y}px) scale(1)`] as [number, string],
            [gatherAt(i) + 0.45, `${OFF};transform:translate(${potAt[0]}px,${potAt[1]}px) scale(.4)`] as [
              number,
              string,
            ],
          ]
        : [
            [t.reset.from, `${ON};transform:translate(${c.x}px,${c.y}px)`] as [number, string],
            [t.reset.to, `${OFF};transform:translate(${c.x}px,${c.y}px)`] as [number, string],
          ];
    return track(`coin${i}`, [
      [tossAt(i) - 0.01, `${OFF};transform:translate(${c.from[0]}px,${c.from[1]}px)`],
      ...path,
      [land + 0.1, `${ON};transform:translate(${c.x}px,${c.y - 1.5}px)`],
      [land + 0.2, `${ON};transform:translate(${c.x}px,${c.y}px)`],
      ...end,
    ]);
  };

  const bow = (k: number) => {
    const at = 2.4 + k * 0.25;
    return drawnPieces([
      [at, "stroke-dashoffset:1;opacity:1"],
      [at + 0.7, "stroke-dashoffset:0;opacity:1"],
      // Taken up from the foot as its leprechaun climbs it.
      [6.8 + k * 0.15, "stroke-dashoffset:0;opacity:1"],
      [7.5 + k * 0.15, "stroke-dashoffset:1;opacity:1"],
    ]).map((stops, j) => track(`bow${k}-${j}`, stops));
  };
  const lep = (k: number) => {
    const l = LANDINGS[k];
    const down = 3.2 + k * 0.25;
    const pts = curve(l.top, l.bend, l.foot, 8);
    const up = 6.6 + k * 0.15;
    return track(`lep${k}`, [
      [down - 0.01, `${OFF};transform:translate(${l.top[0]}px,${l.top[1]}px)`],
      ...along(pts, down, down + 0.8),
      // Gathering: a hop or two by his pot.
      [4.5, `${ON};transform:translate(${l.foot[0]}px,${l.foot[1]}px)`],
      [4.75, `${ON};transform:translate(${l.foot[0]}px,${l.foot[1] - 2}px)`],
      [5, `${ON};transform:translate(${l.foot[0]}px,${l.foot[1]}px)`],
      [5.6, `${ON};transform:translate(${l.foot[0]}px,${l.foot[1]}px)`],
      [5.85, `${ON};transform:translate(${l.foot[0]}px,${l.foot[1] - 2}px)`],
      [6.1, `${ON};transform:translate(${l.foot[0]}px,${l.foot[1]}px)`],
      ...along([...pts].reverse(), up, up + 0.8),
      [up + 0.81, `${OFF};transform:translate(${l.top[0]}px,${l.top[1]}px)`],
    ]);
  };

  // The crossing: from off the left to off the right, at the court's middle when it covers it all.
  const sweep = track("sweep", [
    [t.pass, "transform:translate(-135px,0)"],
    [t.pass + 1.4, "transform:translate(215px,0)"],
  ]);

  return (
    <StoryStage css={css} still={t.pass - STILL_BEFORE}>
      <Defs />
      {acts === 3 &&
        LANDINGS.map((l, k) => {
          const [a, c, b] = [l.top, l.bend, l.foot];
          // Each band drawn down (and taken back up) piece by piece, all in step.
          const pieces = bow(k);
          return (
            <g key={k}>
              {BANDS.map((color, j) => {
                const o = (j - 3) * 1.1;
                return (
                  <Drawn
                    key={j}
                    d={`M${a[0] + o} ${a[1]} Q${c[0] + o} ${c[1] + o * 0.3} ${b[0] + o} ${b[1]}`}
                    stroke={color}
                    strokeWidth={1.25}
                    fill="none"
                    opacity={0.9}
                    pieces={pieces}
                  />
                );
              })}
            </g>
          );
        })}
      {acts >= 2 &&
        COINS.map((_, i) => (
          <g key={i} style={coin(i)}>
            <Coin spin={loop("spin", SPIN, 0.5 + (i % 4) * 0.12)} />
          </g>
        ))}
      {acts === 3 &&
        LANDINGS.map((_, k) => (
          <g key={k} style={lep(k)}>
            <g transform="scale(1.35)">
              <Leprechaun />
            </g>
          </g>
        ))}

      {/* The big rainbow, close to the camera, and its rider. */}
      <g style={sweep}>
        <g filter="url(#gr-soft)">
          {BANDS.map((color, j) => {
            const x = -84 + j * 26 + 13;
            return <path key={j} d={`M${x} -30 Q${x + 40} 50 ${x} 130`} stroke={color} strokeWidth={27} fill="none" />;
          })}
        </g>
        <rect x={-85} y={-30} width={205} height={160} fill="url(#gr-sheen)" />
        {Array.from({ length: 14 }, (_, i) => (
          <path
            key={i}
            d={sparkle(-70 + rand(i, 9) * 150, 5 + rand(i, 10) * 90, 1.2 + rand(i, 11) * 1.6)}
            fill="#FFFDE7"
            style={{ ...loop("wink", WINK, 0.7 + rand(i, 12) * 0.5, "linear", rand(i, 13)) }}
          />
        ))}
        <g transform="translate(24 66) scale(4.2)">
          <Leprechaun />
        </g>
      </g>
    </StoryStage>
  );
}

/** A four-point sparkle at (x, y), r across. */
const sparkle = (x: number, y: number, r: number) =>
  `M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r}Z`;

/** A gold coin, spinning (`spin`: its little loop). */
function Coin({ spin }: { spin: CSSProperties }) {
  return (
    <g style={spin}>
      <ellipse cx={0} cy={0} rx={2.3} ry={2.3} fill="url(#gr-coin)" stroke="#92400E" strokeWidth={0.3} />
      <ellipse cx={0} cy={0} rx={1.45} ry={1.45} fill="none" stroke="#FEF3C7" strokeWidth={0.2} opacity={0.8} />
    </g>
  );
}

/** A leprechaun, feet at (0, 0), about 11 tall, facing right, his pot of gold in front of him. */
function Leprechaun() {
  return (
    <g>
      <ellipse cx={0} cy={0.2} rx={3.2} ry={0.6} fill="#000" opacity={0.25} />
      {/* Boots and legs. */}
      <path d="M-1.6 -2.6 H-0.4 V-0.6 H-1.6Z M0.4 -2.6 H1.6 V-0.6 H0.4Z" fill="#166534" />
      <path d="M-2.2 -0.9 H-0.2 Q0 0 -0.6 0 H-2.2Z M0.2 -0.9 H2.4 Q2.8 0 2 0 H0.2Z" fill="#1C1917" />
      {/* Coat, belt and buckle. */}
      <path d="M-2.3 -2.4 Q-2.6 -5.6 -1.6 -6.8 H1.6 Q2.6 -5.6 2.3 -2.4Z" fill="#15803D" />
      <rect x={-2.35} y={-4.3} width={4.7} height={0.8} fill="#1C1917" />
      <rect x={-0.5} y={-4.4} width={1} height={1} fill="none" stroke="#FACC15" strokeWidth={0.3} />
      {/* Arm out to the pot. */}
      <path d="M1.4 -6 Q3.2 -5.2 3.4 -3.6" stroke="#15803D" strokeWidth={1} fill="none" strokeLinecap="round" />
      {/* Head, ears, beard. */}
      <circle cx={0.2} cy={-8.1} r={1.45} fill="#F5C9A0" />
      <path d="M-1.2 -8 Q-1.4 -5.6 0.3 -5.3 Q2 -5.6 1.6 -8 Q0.3 -6.9 -1.2 -8Z" fill="#EA580C" />
      <circle cx={0.9} cy={-8.4} r={0.18} fill="#1C1917" />
      <path d="M0.6 -7.5 Q1.1 -7.2 1.4 -7.6" stroke="#9A3412" strokeWidth={0.2} fill="none" />
      {/* Top hat with a buckle. */}
      <rect x={-1.9} y={-9.7} width={4.2} height={0.6} rx={0.2} fill="#14532D" />
      <path d="M-1.2 -9.6 L-0.95 -12.4 H1.55 L1.8 -9.6Z" fill="#15803D" />
      <rect x={-1.1} y={-10.5} width={2.8} height={0.6} fill="#1C1917" />
      <rect x={0} y={-10.6} width={0.7} height={0.8} fill="none" stroke="#FACC15" strokeWidth={0.22} />
      {/* The pot of gold. */}
      <path d="M2 -4 H5.6 Q5.8 -1.4 3.8 -1.2 Q1.8 -1.4 2 -4Z" fill="#1C1917" />
      <ellipse cx={3.8} cy={-4} rx={1.9} ry={0.55} fill="#292524" />
      <ellipse cx={3.8} cy={-4.3} rx={1.6} ry={0.6} fill="url(#gr-coin)" />
      <circle cx={3.2} cy={-4.7} r={0.45} fill="#FACC15" stroke="#92400E" strokeWidth={0.1} />
      <circle cx={4.3} cy={-4.8} r={0.45} fill="#FDE047" stroke="#92400E" strokeWidth={0.1} />
    </g>
  );
}

function Defs() {
  return (
    <defs>
      <radialGradient id="gr-coin" cx=".38" cy=".35" r=".7">
        <stop offset="0" stopColor="#FFF7C2" />
        <stop offset=".5" stopColor="#FACC15" />
        <stop offset="1" stopColor="#B45309" />
      </radialGradient>
      <linearGradient id="gr-sheen" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#fff" stopOpacity="0" />
        <stop offset=".45" stopColor="#fff" stopOpacity=".16" />
        <stop offset=".55" stopColor="#fff" stopOpacity="0" />
      </linearGradient>
      <filter id="gr-soft" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="1.4" />
      </filter>
    </defs>
  );
}
