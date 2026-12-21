import type { CSSProperties } from "react";
import StoryStage from "./StoryStage";
import { type Acts, ON, OFF, animations, rand, stays, timing, type Cycle, drawnPieces, stillAt } from "./storyKit";
import Drawn from "./Drawn";

/** A raindrop falling across the frame (a stop every quarter, so drops start all through their fall). */
const FALL: Cycle = [
  [0, "transform:translate(0,-30px)"],
  [0.25, "transform:translate(-2px,10px)"],
  [0.5, "transform:translate(-4px,50px)"],
  [0.75, "transform:translate(-6px,90px)"],
  [1, "transform:translate(-8px,130px)"],
];
/** A drop's splash spreading and fading, eased out by hand (stops every quarter). */
const DROP: Cycle = [
  [0, "transform:scale(0.1);opacity:0.9"],
  [0.25, "transform:scale(0.44);opacity:0.56"],
  [0.5, "transform:scale(0.717);opacity:0.283"],
  [0.75, "transform:scale(0.916);opacity:0.084"],
  [1, "transform:scale(1);opacity:0"],
];

/**
 * Blacktop's story, an act at a time (tiers III to V), every act ending with a sheet of rain sweeping across the
 * court close to the camera and washing it clean:
 * 1. Just the rain.
 * 2. Chalk drawings appear on the blacktop, one line at a time: a hopscotch, a sun, a ball, a heart, a star. Then the
 *    rain.
 * 3. Then the sky darkens, the first drops splash down and puddles spread, before the downpour.
 */

const CHALK: { d: string; color: string }[] = [
  // Hopscotch.
  {
    d: "M10 92 H18 V84 H10Z M10 84 H18 V76 H10Z M6 76 H14 V68 H6Z M14 76 H22 V68 H14Z M10 68 H18 V60 H10Z",
    color: "#FDE68A",
  },
  { d: "M12.6 89 L14.4 87 V89.6 M12.4 81 Q14 79 15 80.6 Q13 82.4 15.4 82.6", color: "#FDE68A" },
  // A sun.
  {
    d: "M84 30 m-5 0 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 M84 21 V18 M84 39 V42 M75 30 H72 M93 30 H96 M77.6 23.6 L75.5 21.5 M90.4 23.6 L92.5 21.5 M77.6 36.4 L75.5 38.5 M90.4 36.4 L92.5 38.5",
    color: "#FACC15",
  },
  // A ball.
  {
    d: "M30 44 m-6 0 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0 M24 44 H36 M30 38 V50 M26 39.6 Q29 44 26 48.4 M34 39.6 Q31 44 34 48.4",
    color: "#FB923C",
  },
  // A heart.
  { d: "M72 78 C64 72 66 64 72 68 C78 64 80 72 72 78Z", color: "#F9A8D4" },
  // A star.
  { d: "M56 56 L58 61.6 L64 61.8 L59.2 65.4 L61 71 L56 67.6 L51 71 L52.8 65.4 L48 61.8 L54 61.6Z", color: "#7DD3FC" },
  // A squiggle under the hoop.
  { d: "M38 24 Q42 20 46 24 T54 24 T62 24", color: "#86EFAC" },
];
const PUDDLES: [number, number, number][] = [
  [26, 70, 9],
  [66, 46, 7],
  [80, 84, 10],
  [44, 88, 6],
];

export default function BlacktopStory({ acts }: { acts: Acts }) {
  const t = timing(acts, { 1: 1.2, 2: 4.4, 3: 7.6 }, 1.6, 0.8);
  const { track, loop, css } = animations(`bt${acts}`, t);
  const storm = acts === 3;

  const chalk = (k: number) => {
    const at = 0.3 + k * 0.5;
    return drawnPieces([
      [at, "stroke-dashoffset:1"],
      [at + 0.55, "stroke-dashoffset:0"],
    ]).map((stops, j) => track(`chalk${k}-${j}`, stops));
  };
  const drawings = track("drawings", stays(0.2, t, 0.01));
  const dark = track("dark", [
    [4, "opacity:0"],
    [5.2, "opacity:1"],
    [t.reset.from, "opacity:1"],
    [t.reset.to, "opacity:0"],
  ]);
  const drops = track("drops", stays(5, t, 0.3));
  const puddle = (k: number) =>
    track(`puddle${k}`, [
      [5.6 + k * 0.3, `${OFF};transform:scale(.2)`],
      [6.6 + k * 0.3, `${ON};transform:scale(1)`],
      [t.reset.from, `${ON};transform:scale(1)`],
      [t.reset.to, `${OFF};transform:scale(1)`],
    ]);

  const sheet = track("sheet", [
    [t.pass, "transform:translate(-200px,0)"],
    [t.pass + 1.6, "transform:translate(300px,0)"],
  ]);

  return (
    <StoryStage css={css} still={stillAt("blacktop", acts, t)}>
      <Defs />
      {storm &&
        PUDDLES.map(([x, y, r], k) => (
          <g key={k} transform={`translate(${x} ${y})`}>
            <ellipse
              rx={r}
              ry={r * 0.55}
              fill="url(#bt-puddle)"
              style={{ ...puddle(k), transformBox: "fill-box", transformOrigin: "center" }}
            />
          </g>
        ))}
      {acts >= 2 && (
        <g style={drawings} filter="url(#bt-chalk)" opacity={0.85}>
          {CHALK.map(({ d, color }, k) => (
            <Drawn
              key={k}
              d={d}
              stroke={color}
              strokeWidth={0.9}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
              pieces={chalk(k)}
            />
          ))}
        </g>
      )}
      {/* The sky darkening over everything. */}
      {storm && <rect x={-10} y={-10} width={120} height={120} fill="#0B1220" fillOpacity={0.42} style={dark} />}
      {storm && (
        <g style={drops}>
          {Array.from({ length: 22 }, (_, i) => (
            <circle
              key={i}
              cx={rand(i, 1) * 100}
              cy={rand(i, 2) * 100}
              r={2.4}
              fill="none"
              stroke="#CBD5E1"
              strokeWidth={0.35}
              style={{
                ...loop("drop", DROP, 0.7 + rand(i, 3) * 0.6, "linear", rand(i, 4)),
                transformBox: "fill-box",
                transformOrigin: "center",
              }}
            />
          ))}
        </g>
      )}

      {/* The downpour sweeping across, close to the camera. */}
      <g style={sheet}>
        <rect x={-150} y={-20} width={300} height={140} fill="url(#bt-sheet)" />
        {Array.from({ length: 120 }, (_, i) => (
          <path
            key={i}
            d={`M${-145 + rand(i, 5) * 290} ${rand(i, 6) * 100} l-2 ${10 + rand(i, 7) * 10}`}
            stroke="#E2E8F0"
            strokeWidth={0.5 + rand(i, 8) * 0.6}
            strokeLinecap="round"
            opacity={0.55}
            style={
              {
                ...loop("fall", FALL, 0.35 + rand(i, 9) * 0.2, "linear", rand(i, 10)),
              } as CSSProperties
            }
          />
        ))}
      </g>
    </StoryStage>
  );
}

function Defs() {
  return (
    <defs>
      <filter id="bt-chalk" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="1" seed="4" result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale="0.7" xChannelSelector="R" yChannelSelector="G" />
      </filter>
      <radialGradient id="bt-puddle" cx=".45" cy=".4" r=".6">
        <stop offset="0" stopColor="#64748B" stopOpacity=".55" />
        <stop offset=".8" stopColor="#1E293B" stopOpacity=".7" />
        <stop offset="1" stopColor="#0F172A" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="bt-sheet" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#1E293B" stopOpacity="0" />
        <stop offset=".1" stopColor="#334155" />
        <stop offset=".9" stopColor="#334155" />
        <stop offset="1" stopColor="#1E293B" stopOpacity="0" />
      </linearGradient>
    </defs>
  );
}
