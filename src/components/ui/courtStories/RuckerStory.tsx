import type { CSSProperties } from "react";
import StoryStage from "./StoryStage";
import { type Acts, ON, OFF, animations, rand, route, stays, timing, type Cycle, stillAt } from "./storyKit";

/** A fan on the sideline bobbing. */
const BOB: Cycle = [
  [0, "transform:translate(0,0)"],
  [0.5, "transform:translate(0,-1.6px)"],
  [1, "transform:translate(0,0)"],
];
/** The dribble. */
const BOUNCE: Cycle = [
  [0, "transform:translate(0,0)"],
  [0.5, "transform:translate(0,5px)"],
  [1, "transform:translate(0,0)"],
];
/** A fan running. */
const RUN: Cycle = [
  [0, "transform:translate(0,0)"],
  [0.5, "transform:translate(0,-3px)"],
  [1, "transform:translate(0,0)"],
];

/**
 * Rucker Park's story, an act at a time (tiers III to V), every act ending with the crowd storming the court, rushing
 * past close to the camera:
 * 1. Just the crowd.
 * 2. The crowd packs the sidelines, and a streetballer dribbles in and breaks out crossover after crossover while
 *    they bounce. Then they storm the court.
 * 3. Then he takes off from the free-throw line and throws it down, the rim shaking, and that's what sets them off.
 */

const SHIRTS = ["#F59E0B", "#15803D", "#DC2626", "#F5F5F5", "#2563EB", "#18181B", "#9333EA", "#EA580C"];
const SKIN = ["#8D5524", "#C68642", "#E0AC69", "#5C3A21", "#F1C27D", "#3B2219"];
/** The rushing crowd: [x, y, scale], around (0, 0), back to front. */
const CROWD = Array.from({ length: 40 }, (_, i): [number, number, number] => [
  (rand(i, 1) - 0.5) * 150,
  -20 + rand(i, 2) * 150,
  2.6 + rand(i, 3) * 2.8,
]).sort((a, b) => a[1] - b[1]);
const RIM: [number, number] = [50, 11];

export default function RuckerStory({ acts }: { acts: Acts }) {
  const t = timing(acts, { 1: 1.2, 2: 4.6, 3: 6.6 }, 1.5, 0.75);
  const { track, loop, css } = animations(`rk${acts}`, t);
  const dunks = acts === 3;

  const sidelines = track("sidelines", stays(0.2, t, 0.5));
  // The streetballer: dribbles in, crosses over left and right (and in act 3 takes off for the rim).
  const player = track(
    "player",
    route(
      dunks
        ? [
            [0.6, -8, 82, 1],
            [1.6, 30, 78, 1],
            [2, 40, 70, -1],
            [2.4, 30, 64, 1],
            [2.8, 46, 54, 1],
            [3.2, 48, 46, 1],
            // Takes off, hangs on the rim, drops back down.
            [3.6, 50, 26, 1],
            [3.75, 50, 24, 1],
            [4.2, 50, 24, 1],
            [4.5, 50, 40, 1],
            [t.reset.from + 0.1, 52, 44, 1],
          ]
        : [
            [0.6, -8, 82, 1],
            [1.6, 30, 78, 1],
            [2, 40, 70, -1],
            [2.4, 30, 64, 1],
            [2.8, 46, 60, -1],
            [3.2, 36, 56, 1],
            [3.6, 52, 54, 1],
            [t.reset.from + 0.1, 52, 54, 1],
          ],
    ),
    "ease-in-out",
  );
  // The ball: bounces at his side as he dribbles; in act 3 it's in his hand on the way up and through the net.
  const dribble = track(
    "dribble",
    dunks
      ? [
          [0, ON],
          [3.2, ON],
          [3.21, OFF],
        ]
      : [[0, ON]],
  );
  const slam = track("slam", [
    [3.2, `${OFF};transform:translate(${RIM[0]}px,${RIM[1] - 2}px)`],
    [3.21, `${ON};transform:translate(${RIM[0] - 4}px,${RIM[1] + 22}px)`],
    [3.6, `${ON};transform:translate(${RIM[0] - 1}px,${RIM[1] - 4}px)`],
    [3.75, `${ON};transform:translate(${RIM[0]}px,${RIM[1]}px)`],
    [4.05, `${ON};transform:translate(${RIM[0]}px,${RIM[1] + 16}px)`],
    [4.3, `${ON};transform:translate(${RIM[0] + 3}px,${RIM[1] + 30}px)`],
    [4.5, `${ON};transform:translate(${RIM[0] + 5}px,${RIM[1] + 24}px)`],
    [4.75, `${ON};transform:translate(${RIM[0] + 7}px,${RIM[1] + 31}px)`],
    [t.reset.from, `${ON};transform:translate(${RIM[0] + 10}px,${RIM[1] + 31}px)`],
    [t.reset.to, `${OFF};transform:translate(${RIM[0] + 10}px,${RIM[1] + 31}px)`],
  ]);
  const shake = track("shake", [
    [3.75, "transform:rotate(0)"],
    [3.85, "transform:rotate(6deg)"],
    [3.95, "transform:rotate(-5deg)"],
    [4.05, "transform:rotate(3deg)"],
    [4.2, "transform:rotate(0)"],
  ]);
  // The sidelines go up when he dunks.
  const roar = track("roar", [
    [3.75, "transform:translate(0,0)"],
    [3.9, "transform:translate(0,-3px)"],
    [4.05, "transform:translate(0,0)"],
    [4.2, "transform:translate(0,-3px)"],
    [4.35, "transform:translate(0,0)"],
  ]);

  const rush = track("rush", [
    [t.pass, "transform:translate(-115px,0)"],
    [t.pass + 1.5, "transform:translate(220px,0)"],
  ]);

  return (
    <StoryStage css={css} still={stillAt("rucker", acts, t)}>
      {acts >= 2 && (
        <>
          <g style={sidelines}>
            <g style={dunks ? roar : undefined}>
              {Array.from({ length: 20 }, (_, i) => {
                const left = i < 10;
                const y = 18 + (i % 10) * 8.6;
                return (
                  <g key={i} transform={`translate(${left ? 3.5 : 96.5} ${y}) scale(${left ? 1 : -1} 1)`}>
                    <g style={{ ...loop("bob", BOB, 0.5 + rand(i, 4) * 0.4, "ease-in-out", rand(i, 5)) }}>
                      <Fan i={i} small />
                    </g>
                  </g>
                );
              })}
            </g>
          </g>
          {dunks && (
            <g transform={`translate(${RIM[0]} ${RIM[1] - 1})`}>
              <g style={{ ...shake, transformBox: "fill-box", transformOrigin: "50% 0" }}>
                <ellipse cy={1} rx={2.2} ry={0.9} fill="none" stroke="#F97316" strokeWidth={0.7} />
              </g>
            </g>
          )}
          <g style={player}>
            <Baller />
            <g style={dribble}>
              <g transform="translate(3.4 -4)">
                <g style={{ ...loop("bounce", BOUNCE, 0.36, "ease-in") }}>
                  <Ball />
                </g>
              </g>
            </g>
          </g>
          {dunks && (
            <g style={slam}>
              <Ball />
            </g>
          )}
        </>
      )}

      {/* The crowd storming the court, close to the camera. */}
      <g style={rush}>
        <rect x={-80} y={-30} width={160} height={160} fill="#18181B" opacity={0.9} rx={40} />
        {CROWD.map(([x, y, s], i) => (
          <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
            <g style={{ ...loop("run", RUN, 0.28 + rand(i, 6) * 0.12, "ease-in-out", rand(i, 7)) }}>
              <Fan i={i} />
            </g>
          </g>
        ))}
      </g>
    </StoryStage>
  );
}

/** A fan, arms up, feet at (0, 0), about 14 tall (`small`: just head, shoulders and arms over a sideline). */
function Fan({ i, small }: { i: number; small?: boolean }) {
  const shirt = SHIRTS[i % SHIRTS.length];
  const skin = SKIN[(i * 5) % SKIN.length];
  const arms: CSSProperties = { stroke: skin, strokeWidth: 1, strokeLinecap: "round", fill: "none" };
  if (small) {
    return (
      <g>
        <path d="M-2 0 Q-2.2 -3 0 -3.2 Q2.2 -3 2 0Z" fill={shirt} />
        <circle cy={-4.4} r={1.3} fill={skin} />
        <path d={i % 3 ? "M-1.6 -2.2 L-2.4 -6" : "M-1.6 -2.2 L-3 -4"} style={arms} />
        <path d="M1.6 -2.2 L2.6 -6" style={arms} />
      </g>
    );
  }
  return (
    <g>
      <path d="M-1.4 0 V-5 M1.4 0 V-5" stroke="#27272A" strokeWidth={1.4} />
      <path d="M-2.6 -4.6 Q-3 -10 -1.6 -10.6 H1.6 Q3 -10 2.6 -4.6Z" fill={shirt} />
      <path d="M-2 -10 L-4 -15.4 M2 -10 L4.2 -15" style={arms} />
      <circle cy={-12.4} r={1.7} fill={skin} />
      <path d="M-1.7 -12.8 Q0 -15 1.7 -12.8" fill={i % 2 ? "#18181B" : "none"} />
    </g>
  );
}

/** The streetballer: headband, jersey and shorts, feet at (0, 0), about 17 tall, facing right. */
function Baller() {
  return (
    <g>
      <ellipse cy={0.3} rx={3.4} ry={0.7} fill="#000" opacity={0.25} />
      <path d="M-1.4 0 V-5 M1.4 0 V-5" stroke="#5C3A21" strokeWidth={1.3} />
      <path d="M-2.2 -0.4 H-0.6 M0.6 -0.4 H2.4" stroke="#F5F5F5" strokeWidth={1} />
      <path d="M-2.4 -4.4 L-2.6 -7.6 H2.6 L2.4 -4.4Z" fill="#15803D" />
      <path d="M-2.4 -7.4 Q-2.8 -12.4 -1.6 -13 H1.6 Q2.8 -12.4 2.4 -7.4Z" fill="#FACC15" />
      <text
        x={0}
        y={-9}
        textAnchor="middle"
        fontSize={3}
        fontWeight={900}
        fill="#15803D"
        fontFamily="system-ui, sans-serif"
      >
        1
      </text>
      <path d="M2.2 -11.8 L3.6 -7.6" stroke="#5C3A21" strokeWidth={0.9} strokeLinecap="round" />
      <path d="M-2.2 -11.8 L-3 -8" stroke="#5C3A21" strokeWidth={0.9} strokeLinecap="round" />
      <circle cy={-14.8} r={1.8} fill="#5C3A21" />
      <rect x={-1.9} y={-15.8} width={3.8} height={0.7} fill="#F5F5F5" />
    </g>
  );
}

function Ball() {
  return (
    <g>
      <circle r={1.5} fill="#EA580C" />
      <path
        d="M-1.5 0 H1.5 M0 -1.5 V1.5 M-1 -1.1 Q0 0 -1 1.1 M1 -1.1 Q0 0 1 1.1"
        stroke="#431407"
        strokeWidth={0.18}
        fill="none"
      />
    </g>
  );
}
