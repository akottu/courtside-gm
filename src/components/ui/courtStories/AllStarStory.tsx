import StoryStage from "./StoryStage";
import {
  type Acts,
  ON,
  OFF,
  animations,
  rand,
  stays,
  timing,
  type Cycle,
  drawnPieces,
  fireFrames,
  FIRE_FRAMES,
  stillAt,
} from "./storyKit";
import Flicker from "./Flicker";
import Drawn from "./Drawn";
import type { Stops } from "./storyKeyframes";

/** A ring of light spreading from the star (it can start a third of the way round). */
const RIPPLE: Cycle = [
  [0, "transform:scale(.3);opacity:0"],
  [0.15, "transform:scale(.615);opacity:.8"],
  [1 / 3, "transform:scale(1);opacity:.627"],
  [2 / 3, "transform:scale(1.7);opacity:.314"],
  [1, "transform:scale(2.4);opacity:0"],
];
/** Fog drifting. */
const DRIFT: Cycle = [
  [0, "transform:translate(-6px,0)"],
  [0.5, "transform:translate(6px,-2px)"],
  [1, "transform:translate(-6px,0)"],
];
/** A laser sweeping between its two angles. */
const SWEEP = ([a, b]: [number, number]): Cycle => [
  [0, `transform:rotate(${a}deg)`],
  [0.5, `transform:rotate(${b}deg)`],
  [1, `transform:rotate(${a}deg)`],
];

/**
 * All-Star's story, an act at a time (tiers III to V): the player intros. Every act ends with a giant chrome star
 * spinning across close to the camera, filling the court:
 * 1. Just the star.
 * 2. Lasers sweep the arena and a star is projected onto the glass floor, drawn in light, rings of light pulsing out
 *    of it. Then the star.
 * 3. Fog rolls in, flame jets burst up at the corners, and the projected star peels up off the floor, spins and
 *    flies away. It was that star all along.
 */

const STAR: [number, number] = [50, 52];
const CROSS = 1.6;
/** The crossing star's size: big enough that its middle alone covers the court as it passes. */
const BIG = 360;

/** A five-pointed star's outline, r to its points, around (0, 0), a point up. */
function star(r: number): string {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = ((i * 36 - 90) * Math.PI) / 180;
    const d = i % 2 ? r * 0.4 : r;
    return `${(Math.cos(a) * d).toFixed(2)} ${(Math.sin(a) * d).toFixed(2)}`;
  });
  return `M${pts.join(" L")}Z`;
}

const LASERS: { from: [number, number]; color: string; sweep: [number, number]; dur: number }[] = [
  { from: [-2, -2], color: "#EF4444", sweep: [20, 70], dur: 1.7 },
  { from: [102, -2], color: "#3B82F6", sweep: [110, 160], dur: 1.9 },
  { from: [-2, 102], color: "#3B82F6", sweep: [-70, -20], dur: 2.1 },
  { from: [102, 102], color: "#EF4444", sweep: [-160, -110], dur: 1.6 },
  { from: [50, -4], color: "#F8FAFC", sweep: [60, 120], dur: 2.4 },
];
const JETS: [number, number][] = [
  [9, 92],
  [91, 92],
  [9, 34],
  [91, 34],
];

export default function AllStarStory({ acts }: { acts: Acts }) {
  const base = timing(acts, { 1: 1.2, 2: 3.9, 3: 6.2 }, CROSS, CROSS / 2);
  // The star is so big and fast that the court is only all covered for a moment: reset in that moment.
  const mid = base.pass + CROSS / 2;
  const t = { ...base, reset: { from: mid - 0.06, to: mid + 0.06 } };
  const { track, loop, css } = animations(`as${acts}`, t);
  const intro = acts === 3;
  // The jets' fire rising: its frames shown in turn, a turn every 0.6s.
  const flames = fireFrames().map((frame, k) => loop(`flame${k}`, frame, 0.6));

  const lasers = track("lasers", stays(0.2, t, 0.4));
  const draw = drawnPieces([
    [0.8, "stroke-dashoffset:1"],
    [1.8, "stroke-dashoffset:0"],
  ]).map((stops, j) => track(`draw${j}`, stops));
  const fill = track("fill", [
    [1.8, OFF],
    [2.2, ON],
  ]);
  const ripples = track("ripples", stays(2.2, t, 0.3));
  // The projected star: on the floor; in act 3 it peels up, spins and flies off the top.
  const projected = track(
    "projected",
    intro
      ? [
          [0.7, `${OFF};transform:translate(0,0) rotate(0) scale(1)`],
          [0.8, `${ON};transform:translate(0,0) rotate(0) scale(1)`],
          [4.6, `${ON};transform:translate(0,0) rotate(0) scale(1)`],
          [5, `${ON};transform:translate(0,-6px) rotate(40deg) scale(1.25)`],
          [5.7, `${ON};transform:translate(-30px,-110px) rotate(300deg) scale(.7)`],
          [5.71, `${OFF};transform:translate(-30px,-110px) rotate(300deg) scale(.7)`],
        ]
      : stays(0.7, t, 0.1, "transform:translate(0,0)"),
  );
  const fog = track("fog", stays(1, t, 1.2));
  const jet = (k: number) => {
    const first = (k % 2 ? 3.3 : 2.6) + (k > 1 ? 0.35 : 0);
    const stops: Stops = [[0, `${OFF};transform:scaleY(0)`]];
    [first, first + 1.4].forEach((b) => {
      stops.push([b, `${OFF};transform:scaleY(0)`]);
      stops.push([b + 0.08, `${ON};transform:scaleY(1.1)`]);
      stops.push([b + 0.4, `${ON};transform:scaleY(.9)`]);
      stops.push([b + 0.65, `${OFF};transform:scaleY(.3)`]);
    });
    return track(`jet${k}`, stops, "ease-out");
  };

  const spin = track("spin", [
    [base.pass, `transform:translate(${-BIG - 40}px,50px) rotate(0deg)`],
    [base.pass + CROSS, `transform:translate(${100 + BIG + 40}px,50px) rotate(-150deg)`],
  ]);

  return (
    <StoryStage css={css} still={stillAt("all-star", acts, t)}>
      <Defs />
      {acts >= 2 && (
        <>
          {/* The star projected on the floor, drawn in light, rings pulsing out of it. */}
          <g transform={`translate(${STAR[0]} ${STAR[1]})`}>
            <g style={ripples}>
              {[0, 1, 2].map((k) => (
                <path
                  key={k}
                  d={star(22)}
                  fill="none"
                  stroke="#7DD3FC"
                  strokeWidth={0.6}
                  style={{ ...loop("ripple", RIPPLE, 2.4, "linear", k * 0.8), mixBlendMode: "screen" }}
                />
              ))}
            </g>
            <g style={projected}>
              <path d={star(22)} fill="url(#as-proj)" style={fill} />
              <g filter="url(#as-glow)">
                <Drawn
                  d={star(22)}
                  fill="none"
                  stroke="#E0F2FE"
                  strokeWidth={1.1}
                  strokeLinejoin="round"
                  pieces={draw}
                />
              </g>
            </g>
          </g>
          {intro && (
            <>
              <g style={fog} filter="url(#as-fog)">
                {Array.from({ length: 7 }, (_, i) => (
                  <ellipse
                    key={i}
                    cx={i * 17 - 4}
                    cy={92 - (i % 2) * 6}
                    rx={18}
                    ry={8}
                    fill="#E2E8F0"
                    opacity={0.35}
                    style={{ ...loop("drift", DRIFT, 3 + rand(i, 1) * 2, "ease-in-out", rand(i, 2) * 3) }}
                  />
                ))}
              </g>
              {JETS.map(([x, y], k) => (
                <g key={k} transform={`translate(${x} ${y})`}>
                  <g style={{ ...jet(k), transformBox: "fill-box", transformOrigin: "50% 100%" }}>
                    <Flicker filter="as-fire" frames={flames}>
                      <path d="M0 0 C-5 0 -5 -14 0 -30 C5 -14 5 0 0 0Z" fill="url(#as-flame)" />
                      <path d="M0 0 C-2.6 0 -2.6 -9 0 -19 C2.6 -9 2.6 0 0 0Z" fill="#FFF7D6" />
                    </Flicker>
                  </g>
                  <rect x={-2.4} y={-1} width={4.8} height={2} rx={0.5} fill="#334155" />
                </g>
              ))}
            </>
          )}
          {/* Lasers sweeping the arena. */}
          <g style={lasers} filter="url(#as-glow)">
            {LASERS.map((l, i) => (
              <g key={i} transform={`translate(${l.from[0]} ${l.from[1]})`}>
                <g style={{ ...loop(`sweep${i}`, SWEEP(l.sweep), l.dur, "ease-in-out", i * 0.4) }}>
                  <path
                    d="M0 -0.25 L150 -1.2 L150 1.2 L0 0.25Z"
                    fill={l.color}
                    opacity={0.55}
                    style={{ mixBlendMode: "screen" }}
                  />
                </g>
              </g>
            ))}
          </g>
        </>
      )}

      {/* The star spinning by, close to the camera. */}
      <g style={spin}>
        <path d={star(BIG)} fill="url(#as-chrome)" stroke="#C8102E" strokeWidth={14} strokeLinejoin="round" />
        <path d={star(BIG * 0.9)} fill="none" stroke="#1D428A" strokeWidth={8} strokeLinejoin="round" />
        <path d={star(BIG * 0.55)} fill="none" stroke="#FFFFFF" strokeWidth={3} strokeLinejoin="round" opacity={0.6} />
      </g>
    </StoryStage>
  );
}

function Defs() {
  return (
    <defs>
      <radialGradient id="as-proj">
        <stop offset="0" stopColor="#E0F2FE" stopOpacity=".75" />
        <stop offset=".6" stopColor="#38BDF8" stopOpacity=".45" />
        <stop offset="1" stopColor="#1D4ED8" stopOpacity=".25" />
      </radialGradient>
      <linearGradient id="as-chrome" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#F8FAFC" />
        <stop offset=".3" stopColor="#94A3B8" />
        <stop offset=".5" stopColor="#F1F5F9" />
        <stop offset=".7" stopColor="#64748B" />
        <stop offset="1" stopColor="#E2E8F0" />
      </linearGradient>
      <linearGradient id="as-flame" x1="0" y1="1" x2="0" y2="0">
        <stop offset="0" stopColor="#FFD23F" />
        <stop offset=".45" stopColor="#FF7A00" />
        <stop offset=".8" stopColor="#C81D00" stopOpacity=".8" />
        <stop offset="1" stopColor="#5A0A00" stopOpacity="0" />
      </linearGradient>
      <filter id="as-glow" x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="0.8" result="g" />
        <feMerge>
          <feMergeNode in="g" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
      {/* Flame jets' fire, a frame of its rising texture each (Flicker). */}
      {Array.from({ length: FIRE_FRAMES }, (_, k) => (
        <filter
          key={k}
          id={`as-fire${k}`}
          x="-100%"
          y="-30%"
          width="300%"
          height="140%"
          primitiveUnits="userSpaceOnUse"
        >
          <feTurbulence type="fractalNoise" baseFrequency="0.15 0.3" numOctaves="2" seed="5" result="n" />
          <feOffset in="n" dy={(-30 * k) / FIRE_FRAMES} result="m" />
          <feDisplacementMap
            in="SourceGraphic"
            in2="m"
            scale="4"
            xChannelSelector="R"
            yChannelSelector="G"
            result="d"
          />
          <feGaussianBlur in="d" stdDeviation="1.6" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="d" />
          </feMerge>
        </filter>
      ))}
      <filter id="as-fog" x="-20%" y="-50%" width="140%" height="200%">
        <feGaussianBlur stdDeviation="4" />
      </filter>
    </defs>
  );
}
