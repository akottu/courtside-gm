import type { CSSProperties } from "react";
import StoryStage from "./StoryStage";
import {
  type Acts,
  ON,
  OFF,
  animations,
  rand,
  timing,
  type Cycle,
  fireFrames,
  FIRE_FRAMES,
  STILL_BEFORE,
} from "./storyKit";
import Flicker from "./Flicker";

/** A bubble in the molten gold swelling and bursting, eased out by hand. */
const BUBBLE: Cycle = [
  [0, "transform:scale(0);opacity:0.9"],
  [0.25, "transform:scale(0.378);opacity:0.56"],
  [0.5, "transform:scale(0.685);opacity:0.283"],
  [0.75, "transform:scale(0.907);opacity:0.084"],
  [1, "transform:scale(1);opacity:0"],
];
/** A spark flying off, eased out by hand. */
const SPARK: Cycle = [
  [0, "transform:translate(calc(var(--sx) * 0),calc(var(--sy) * 0));opacity:1"],
  [0.25, "transform:translate(calc(var(--sx) * 0.378),calc(var(--sy) * 0.378));opacity:0.622"],
  [0.5, "transform:translate(calc(var(--sx) * 0.685),calc(var(--sy) * 0.685));opacity:0.315"],
  [0.75, "transform:translate(calc(var(--sx) * 0.907),calc(var(--sy) * 0.907));opacity:0.093"],
  [1, "transform:translate(calc(var(--sx) * 1),calc(var(--sy) * 1));opacity:0"],
];
/** A gem's glint. */
const WINK: Cycle = [
  [0, "opacity:0;transform:scale(.4)"],
  [0.7, "opacity:0;transform:scale(.4)"],
  [0.85, "opacity:1;transform:scale(1)"],
  [1, "opacity:0;transform:scale(.4)"],
];

/**
 * Ring Season's story, an act at a time (tiers III to V), every act ending with a championship ring flying up out of
 * the court and past the camera, its band sweeping over the whole screen:
 * 1. Just the ring flying by.
 * 2. Molten gold pours down onto center court, pools, glows, and draws itself into a ring that cools to gold. Then
 *    it flies by.
 * 3. A purple stone drops into its setting and diamonds pop in around it; the ring rises onto its edge, spins, and
 *    takes off. It was that ring all along.
 */

const AT: [number, number] = [50, 58];
const CROSS = 1.5;
/** The ring that flies by: its hole's and band's radii at full size. */
const HOLE = 120;
const BAND = 280;

export default function RingSeasonStory({ acts }: { acts: Acts }) {
  const base = timing(acts, { 1: 1.2, 2: 5.2, 3: 7.6 }, CROSS, 0.95);
  // The band only covers everything for a moment as it sweeps by: reset in that moment.
  const mid = base.pass + 0.95;
  const t = { ...base, reset: { from: mid - 0.06, to: mid + 0.06 } };
  const { track, loop, css } = animations(`rs${acts}`, t);
  // The molten gold moving: its frames shown in turn, a turn every 0.8s.
  const melt = fireFrames().map((frame, k) => loop(`melt${k}`, frame, 0.8));
  const gems = acts === 3;

  const stream = track(
    "stream",
    [
      [0.3, `${OFF};transform:scaleY(0)`],
      [0.31, `${ON};transform:scaleY(0)`],
      [0.6, `${ON};transform:scaleY(1)`],
      [2.3, `${ON};transform:scaleY(1)`],
      [2.6, `${OFF};transform:scaleY(1)`],
    ],
    "ease-in",
  );
  const pool = track(
    "pool",
    [
      [0.55, `${OFF};transform:scale(0)`],
      [0.6, `${ON};transform:scale(.2)`],
      [2.4, `${ON};transform:scale(1)`],
      [2.8, `${ON};transform:scale(1)`],
      [3.5, `${OFF};transform:scale(.7)`],
    ],
    "ease-out",
  );
  const sparks = track("sparks", [
    [0.6, OFF],
    [0.7, ON],
    [2.3, ON],
    [2.6, OFF],
  ]);
  // The pool draws itself into a ring: molten first, then cooling to gold.
  const molten = track("molten", [
    [2.7, `${OFF};transform:scale(1.4)`],
    [3.4, `${ON};transform:scale(1)`],
    [3.8, `${ON};transform:scale(1)`],
    [4.6, `${OFF};transform:scale(1)`],
  ]);
  const steam = track("steam", [
    [3.6, `${OFF};transform:translate(0,0)`],
    [4, `${ON};transform:translate(0,-4px)`],
    [4.9, `${OFF};transform:translate(0,-12px)`],
  ]);
  // The ring itself: lying on the floor (squashed: seen from above at an angle) once it's cooled; in act 3 it rises
  // onto its edge and spins before it takes off.
  const ring = track(
    "ring",
    gems
      ? [
          [2.7, `${OFF};transform:translate(0,0) scale(1,.45)`],
          [3.4, `${ON};transform:translate(0,0) scale(1,.45)`],
          [6.2, `${ON};transform:translate(0,0) scale(1,.45)`],
          [6.6, `${ON};transform:translate(0,-8px) scale(1,1)`],
          [7.6, `${ON};transform:translate(0,-10px) scale(1,1)`],
          [7.61, `${OFF};transform:translate(0,-10px) scale(1,1)`],
        ]
      : [
          [2.7, `${OFF};transform:translate(0,0) scale(1,.45)`],
          [3.4, `${ON};transform:translate(0,0) scale(1,.45)`],
          [t.pass, `${ON};transform:translate(0,0) scale(1,.45)`],
          [t.pass + 0.01, `${OFF};transform:translate(0,0) scale(1,.45)`],
        ],
    "ease-out",
  );
  const spin = track("spin", [
    [6.6, "transform:scaleX(1)"],
    ...Array.from({ length: 8 }, (_, i): [number, string] => [6.7 + i * 0.11, `transform:scaleX(${i % 2 ? 1 : 0.1})`]),
  ]);
  const stone = track("stone", [
    [4.8, `${OFF};transform:translate(0,-20px) scale(2)`],
    [5.1, `${ON};transform:translate(0,0) scale(1)`],
  ]);
  const diamond = (k: number) =>
    track(`diamond${k}`, [
      [5.3 + k * 0.12, `${OFF};transform:scale(0)`],
      [5.42 + k * 0.12, `${ON};transform:scale(1.5)`],
      [5.55 + k * 0.12, `${ON};transform:scale(1)`],
    ]);

  // Takes off from where the ring stood (act 3), or out of the distance at center court.
  const fly = track("fly", [
    [t.pass - 0.01, `${OFF};transform:translate(${AT[0]}px,${AT[1] - 10}px) scale(.05)`],
    [t.pass, `${ON};transform:translate(${AT[0]}px,${AT[1] - 10}px) scale(.05)`],
    [t.pass + 0.6, `${ON};transform:translate(-40px,58px) scale(.5)`],
    [mid, `${ON};transform:translate(-130px,50px) scale(1)`],
    [t.pass + CROSS, `${ON};transform:translate(-560px,40px) scale(1.3)`],
    [t.pass + CROSS + 0.01, `${OFF};transform:translate(-560px,40px) scale(1.3)`],
  ]);

  return (
    <StoryStage css={css} still={t.pass - STILL_BEFORE}>
      <Defs />
      {acts >= 2 && (
        <>
          {/* The pour, from up out of the frame. */}
          <g style={{ ...stream, transformBox: "fill-box", transformOrigin: "50% 0" }}>
            <Flicker filter="rs-molten" frames={melt}>
              <rect x={AT[0] - 1.8} y={-6} width={3.6} height={AT[1] + 6} fill="url(#rs-stream)" />
            </Flicker>
          </g>
          <g transform={`translate(${AT[0]} ${AT[1]})`}>
            <g style={pool}>
              <Flicker filter="rs-molten" frames={melt}>
                <ellipse rx={17} ry={8} fill="url(#rs-pool)" />
              </Flicker>
              {Array.from({ length: 6 }, (_, i) => (
                <circle
                  key={i}
                  cx={(rand(i, 1) - 0.5) * 20}
                  cy={(rand(i, 2) - 0.5) * 8}
                  r={1.2}
                  fill="none"
                  stroke="#FFF7D6"
                  strokeWidth={0.3}
                  style={{
                    ...loop("bubble", BUBBLE, 0.6 + rand(i, 3) * 0.5, "linear", rand(i, 4)),
                    transformBox: "fill-box",
                    transformOrigin: "center",
                  }}
                />
              ))}
            </g>
            <g style={sparks}>
              {Array.from({ length: 14 }, (_, i) => (
                <circle
                  key={i}
                  r={0.45}
                  fill="#FFE9A8"
                  style={
                    {
                      "--sx": `${(rand(i, 5) - 0.5) * 30}px`,
                      "--sy": `${-4 - rand(i, 6) * 14}px`,
                      ...loop("spark", SPARK, 0.4 + rand(i, 7) * 0.4, "linear", rand(i, 8)),
                    } as CSSProperties
                  }
                />
              ))}
            </g>
            {/* The ring: gold, lying on the floor, with the molten one over it until it cools. */}
            <g style={ring}>
              <g style={gems ? spin : undefined}>
                <Band r={10} />
                {gems && (
                  <g transform="translate(0 -10)">
                    <g style={stone}>
                      <circle r={3.2} fill="url(#rs-stone)" stroke="#D4A017" strokeWidth={0.8} />
                      <ellipse cx={-1} cy={-1.1} rx={0.9} ry={0.5} fill="#fff" opacity={0.6} />
                    </g>
                    {DIAMONDS.map(([dx, dy], k) => (
                      <g key={k} transform={`translate(${dx} ${dy})`}>
                        <g style={diamond(k)}>
                          <circle r={0.9} fill="#F8FAFC" stroke="#94A3B8" strokeWidth={0.15} />
                          <path
                            d="M-0.6 0 L0 -0.7 L0.6 0 L0 0.7Z"
                            fill="#fff"
                            style={{ ...loop("wink", WINK, 1 + k * 0.17) }}
                          />
                        </g>
                      </g>
                    ))}
                  </g>
                )}
              </g>
            </g>
            <g style={molten}>
              <Flicker filter="rs-molten" frames={melt}>
                <g transform="scale(1 .45)">
                  <circle r={10} fill="none" stroke="url(#rs-stream)" strokeWidth={4.4} />
                </g>
              </Flicker>
            </g>
            <g style={steam} filter="url(#rs-blur)">
              {[-7, 0, 7].map((x) => (
                <ellipse key={x} cx={x} cy={-5} rx={3} ry={5} fill="#F1F5F9" opacity={0.5} />
              ))}
            </g>
          </g>
        </>
      )}

      {/* The ring flying up past the camera, its band sweeping over everything. */}
      <g style={fly}>
        <Band r={(HOLE + BAND) / 2} width={BAND - HOLE} engraved />
        <g transform={`translate(0 ${-(HOLE + BAND) / 2})`}>
          <circle r={62} fill="url(#rs-stone)" stroke="#D4A017" strokeWidth={14} />
          <ellipse cx={-18} cy={-20} rx={16} ry={9} fill="#fff" opacity={0.45} />
        </g>
      </g>
    </StoryStage>
  );
}

/** The diamonds around the stone, from its middle. */
const DIAMONDS: [number, number][] = [
  [-5.2, 1.6],
  [5.2, 1.6],
  [-4.4, -1.6],
  [4.4, -1.6],
  [-2, -3.8],
  [2, -3.8],
];

/** A gold ring's band, face on: r to the middle of the band, `width` across (two fifths of r unless given). */
function Band({ r, width, engraved }: { r: number; width?: number; engraved?: boolean }) {
  const w = width ?? r * 0.4;
  return (
    <g>
      <circle r={r} fill="none" stroke="url(#rs-gold)" strokeWidth={w} />
      <circle r={r + w / 2 - w * 0.06} fill="none" stroke="#FFF1B8" strokeWidth={w * 0.05} opacity={0.6} />
      <circle r={r - w / 2 + w * 0.05} fill="none" stroke="#7C5A0B" strokeWidth={w * 0.06} />
      {engraved && (
        <>
          <path id="rs-engrave" d={`M${-r} 0 A${r} ${r} 0 0 0 ${r} 0`} fill="none" />
          <text
            fontSize={w * 0.34}
            fontWeight={900}
            letterSpacing={w * 0.06}
            fill="#8A6510"
            fontFamily="system-ui, sans-serif"
          >
            <textPath href="#rs-engrave" startOffset="50%" textAnchor="middle">
              CHAMPIONS
            </textPath>
          </text>
        </>
      )}
    </g>
  );
}

function Defs() {
  return (
    <defs>
      <radialGradient id="rs-gold" cx=".4" cy=".35" r=".75">
        <stop offset="0" stopColor="#FFF1B8" />
        <stop offset=".45" stopColor="#E0B23A" />
        <stop offset="1" stopColor="#8A6510" />
      </radialGradient>
      <radialGradient id="rs-stone" cx=".4" cy=".35" r=".75">
        <stop offset="0" stopColor="#C4B5FD" />
        <stop offset=".45" stopColor="#6D28D9" />
        <stop offset="1" stopColor="#2E1065" />
      </radialGradient>
      <linearGradient id="rs-stream" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#F97316" />
        <stop offset=".5" stopColor="#FFF7D6" />
        <stop offset="1" stopColor="#F97316" />
      </linearGradient>
      <radialGradient id="rs-pool">
        <stop offset="0" stopColor="#FFF7D6" />
        <stop offset=".4" stopColor="#FACC15" />
        <stop offset=".8" stopColor="#F97316" />
        <stop offset="1" stopColor="#B91C1C" stopOpacity=".3" />
      </radialGradient>
      {/* Molten gold, a frame of its moving texture each (Flicker). */}
      {Array.from({ length: FIRE_FRAMES }, (_, k) => (
        <filter
          key={k}
          id={`rs-molten${k}`}
          x="-40%"
          y="-40%"
          width="180%"
          height="180%"
          primitiveUnits="userSpaceOnUse"
        >
          <feTurbulence type="fractalNoise" baseFrequency="0.25" numOctaves="2" seed="9" result="n" />
          <feOffset in="n" dy={(20 * k) / FIRE_FRAMES} result="m" />
          <feDisplacementMap
            in="SourceGraphic"
            in2="m"
            scale="1.6"
            xChannelSelector="R"
            yChannelSelector="G"
            result="d"
          />
          <feGaussianBlur in="d" stdDeviation="1.4" result="g" />
          <feMerge>
            <feMergeNode in="g" />
            <feMergeNode in="d" />
          </feMerge>
        </filter>
      ))}
      <filter id="rs-blur" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="1.6" />
      </filter>
    </defs>
  );
}
