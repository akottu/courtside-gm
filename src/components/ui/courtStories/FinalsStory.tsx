import StoryStage from "./StoryStage";
import { type Acts, ON, OFF, animations, rand, stays, timing, type Cycle, drawnPieces, stillAt } from "./storyKit";
import Drawn from "./Drawn";
import type { Stops } from "./storyKeyframes";

/** A streamer swaying. */
const SWAY: Cycle = [
  [0, "transform:translateX(-1.5px)"],
  [0.5, "transform:translateX(1.5px)"],
  [1, "transform:translateX(-1.5px)"],
];

/**
 * The Finals' story, an act at a time (tiers III to V), every act ending with an avalanche of gold streamers and
 * confetti pouring down from the rafters, close to the camera, burying the court:
 * 1. Just the avalanche.
 * 2. Confetti cannons fire from all four corners, volley after volley, until the floor is covered in gold and
 *    streamers. Then the avalanche.
 * 3. It starts with the game clock: 3.0 seconds left, a shot from half court hanging in the air as the clock runs
 *    down, the buzzer, and the ball dropping through. That's what set off the cannons.
 */

const CORNERS: [number, number][] = [
  [-4, -4],
  [104, -4],
  [-4, 104],
  [104, 104],
];
const COLORS = ["#D4A017", "#FDE68A", "#F8FAFC", "#0B1B3F", "#E0B23A"];
/** The confetti fired: which corner, which volley, and where each piece lands. */
const PIECES = Array.from({ length: 128 }, (_, i) => {
  const corner = i % 4;
  const [cx, cy] = CORNERS[corner];
  // Fanned out from the corner toward the middle of the floor.
  const reach = 22 + rand(i, 1) * 62;
  const aim = Math.atan2(50 - cy, 50 - cx) + (rand(i, 2) - 0.5) * 1.3;
  return {
    corner,
    volley: Math.floor(i / 4) % 2,
    x: cx + Math.cos(aim) * reach,
    y: cy + Math.sin(aim) * reach,
    turn: rand(i, 3) * 720,
    color: COLORS[i % COLORS.length],
    long: i % 5 === 0,
  };
});
const RIM: [number, number] = [50, 11];
const CROSS = 1.6;
/** When the clock starts running from 3.0. */
const RUN = 0.4;

export default function FinalsStory({ acts }: { acts: Acts }) {
  // Act 3: the clock and the shot come first, the cannons after.
  const d = acts === 3 ? 3.9 : 0.3;
  const t = timing(acts, { 1: 1.2, 2: d + 3, 3: d + 3 }, CROSS, CROSS / 2);
  const { track, loop, css } = animations(`fn${acts}`, t);
  const shot = acts === 3;

  const piece = (i: number) => {
    const p = PIECES[i];
    const [cx, cy] = CORNERS[p.corner];
    const at = d + p.volley + (i % 7) * 0.03;
    const mx = (cx + p.x) / 2;
    const my = (cy + p.y) / 2;
    return track(`p${i}`, [
      [at - 0.01, `${OFF};transform:translate(${cx}px,${cy}px) rotate(0) scale(1.8)`],
      [at, `${ON};transform:translate(${cx}px,${cy}px) rotate(0) scale(1.8)`],
      [at + 0.25, `${ON};transform:translate(${mx}px,${my}px) rotate(${p.turn * 0.6}deg) scale(1.5)`],
      [at + 0.9, `${ON};transform:translate(${p.x}px,${p.y}px) rotate(${p.turn}deg) scale(1)`],
      [t.reset.from, `${ON};transform:translate(${p.x}px,${p.y}px) rotate(${p.turn}deg) scale(1)`],
      [t.reset.to, `${OFF};transform:translate(${p.x}px,${p.y}px) rotate(${p.turn}deg) scale(1)`],
    ]);
  };
  const streamer = (k: number) => {
    const at = d + (k % 2) + 0.05;
    return drawnPieces([
      [at, "stroke-dashoffset:1;opacity:1"],
      [at + 0.7, "stroke-dashoffset:0;opacity:1"],
      [t.reset.from, "stroke-dashoffset:0;opacity:1"],
      [t.reset.to, "stroke-dashoffset:0;opacity:0"],
    ]).map((stops, j) => track(`streamer${k}-${j}`, stops));
  };
  const smoke = (c: number) =>
    track(`smoke${c}`, [
      [d, `${OFF};transform:scale(.2)`],
      [d + 0.1, `${ON};transform:scale(.6)`],
      [d + 0.9, `${OFF};transform:scale(1.4)`],
      [d + 1, `${OFF};transform:scale(.2)`],
      [d + 1.1, `${ON};transform:scale(.6)`],
      [d + 1.9, `${OFF};transform:scale(1.4)`],
    ]);

  // The clock: 3.0, then running down to 0.0 from RUN.
  const shown = (from: number, to: number): Stops => [
    [0, from <= 0 ? ON : OFF],
    ...(from > 0
      ? ([
          [from - 0.001, OFF],
          [from, ON],
        ] as Stops)
      : []),
    ...(to < Infinity
      ? ([
          [to - 0.001, ON],
          [to, OFF],
        ] as Stops)
      : []),
  ];
  // Each tenth ticks off at RUN + 0.1, + 0.2, ... so 0.0 shows at RUN + 3, with the buzzer.
  const tick = (k: number) => RUN + (k + 1) * 0.1;
  const second = (n: number) =>
    track(`sec${n}`, shown(n === 3 ? 0 : RUN + 0.1 + 2 - n, n === 0 ? Infinity : RUN + 0.1 + 3 - n));
  // The tenths: a strip of digits (0, 9, 8 ... 1) slid to the one showing, a tick at a time.
  const strip = (k: number) => (k < 0 ? 0 : ((k % 10) + 1) % 10);
  const tenths = track("tenths", [
    [0, "transform:translateY(0)"],
    ...Array.from({ length: 30 }, (_, k): Stops => [
      [tick(k) - 0.001, `transform:translateY(${-8 * strip(k - 1)}px)`],
      [tick(k), `transform:translateY(${-8 * strip(k)}px)`],
    ]).flat(),
  ]);
  const board = track("board", stays(0.05, t, 0.2));
  const buzzer = track("buzzer", [
    [RUN + 3, OFF],
    [RUN + 3.05, ON],
    [RUN + 3.3, OFF],
    [RUN + 3.45, ON],
    [RUN + 3.8, OFF],
  ]);
  // The shot: from half court, high in the air (bigger: nearer the camera) as the clock runs, through the net
  // just after the buzzer.
  const ball = track(
    "ball",
    [
      [0.7, `${OFF};transform:translate(50px,98px) scale(1)`],
      [0.75, `${ON};transform:translate(50px,96px) scale(1)`],
      [1.9, `${ON};transform:translate(50px,58px) scale(2.3)`],
      [3.3, `${ON};transform:translate(50px,${RIM[1] - 2}px) scale(1.05)`],
      [3.55, `${ON};transform:translate(50px,${RIM[1]}px) scale(.85)`],
      [3.75, `${ON};transform:translate(50px,${RIM[1] + 8}px) scale(.8)`],
      [3.76, `${OFF};transform:translate(50px,${RIM[1] + 8}px) scale(.8)`],
    ],
    "ease-in-out",
  );
  const swish = track("swish", [
    [3.55, `${OFF};transform:scale(.3)`],
    [3.6, `${ON};transform:scale(.5)`],
    [4.1, `${OFF};transform:scale(2)`],
  ]);

  const avalanche = track("avalanche", [
    [t.pass, "transform:translate(0,-215px)"],
    [t.pass + CROSS, "transform:translate(0,265px)"],
  ]);

  return (
    <StoryStage css={css} still={stillAt("finals", acts, t)}>
      <Defs />
      {shot && (
        <>
          {/* The game clock. */}
          <g transform="translate(16 20)" style={board}>
            <rect x={-10} y={-5} width={20} height={10} rx={1.4} fill="#0A0A0A" stroke="#3F3F46" strokeWidth={0.5} />
            <rect x={-10} y={-5} width={20} height={10} rx={1.4} fill="#DC2626" style={buzzer} />
            <g fontFamily="ui-monospace, monospace" fontWeight={700} fontSize={7} fill="#FACC15" textAnchor="middle">
              {[3, 2, 1, 0].map((n) => (
                <text key={n} x={-3.4} y={2.5} style={second(n)}>
                  {n}
                </text>
              ))}
              <text x={0} y={2.5}>
                .
              </text>
              <g clipPath="url(#fn-tenth)">
                <g style={tenths}>
                  {[0, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((n, j) => (
                    <text key={n} x={3.6} y={2.5 + j * 8}>
                      {n}
                    </text>
                  ))}
                </g>
              </g>
            </g>
          </g>
          <g transform={`translate(${RIM[0]} ${RIM[1]})`}>
            <circle r={6} fill="none" stroke="#FDE68A" strokeWidth={0.8} style={swish} />
          </g>
          <g style={ball}>
            <ellipse cy={5} rx={1.8} ry={0.6} fill="#000" opacity={0.2} />
            <circle r={2} fill="#EA580C" />
            <path
              d="M-2 0 H2 M0 -2 V2 M-1.4 -1.4 Q0 0 -1.4 1.4 M1.4 -1.4 Q0 0 1.4 1.4"
              stroke="#431407"
              strokeWidth={0.22}
              fill="none"
            />
          </g>
        </>
      )}
      {acts >= 2 && (
        <>
          {/* Streamers shot from each corner, curling out over the floor. */}
          {CORNERS.flatMap(([cx, cy], c) =>
            [0, 1, 2].map((j) => {
              const k = c * 3 + j;
              const aim = Math.atan2(50 - cy, 50 - cx) + (j - 1) * 0.4;
              const len = 50 + j * 14;
              const ex = cx + Math.cos(aim) * len;
              const ey = cy + Math.sin(aim) * len;
              const nx = -Math.sin(aim) * 8;
              const ny = Math.cos(aim) * 8;
              return (
                <Drawn
                  key={k}
                  d={`M${cx} ${cy} C${cx + (ex - cx) * 0.3 + nx} ${cy + (ey - cy) * 0.3 + ny} ${cx + (ex - cx) * 0.6 - nx} ${cy + (ey - cy) * 0.6 - ny} ${ex} ${ey}`}
                  stroke={COLORS[k % 3]}
                  strokeWidth={1.1}
                  fill="none"
                  strokeLinecap="round"
                  pieces={streamer(k)}
                />
              );
            }),
          )}
          {PIECES.map((p, i) => (
            <g key={i} style={piece(i)}>
              <rect
                x={-0.7}
                y={p.long ? -1.8 : -1}
                width={1.4}
                height={p.long ? 3.6 : 2}
                fill={p.color}
                stroke={p.color === "#F8FAFC" ? "#CBD5E1" : "none"}
                strokeWidth={0.15}
              />
            </g>
          ))}
          {/* The cannons' smoke. */}
          {CORNERS.map(([cx, cy], c) => (
            <g key={c} transform={`translate(${cx} ${cy})`}>
              <circle r={14} fill="url(#fn-smoke)" style={smoke(c)} />
            </g>
          ))}
        </>
      )}

      {/* The avalanche from the rafters, close to the camera. */}
      <g style={avalanche}>
        <rect x={-10} y={-110} width={120} height={190} fill="url(#fn-wall)" />
        {/* Its trailing edge: more streamers and confetti still tumbling after it. */}
        {Array.from({ length: 26 }, (_, i) => {
          const x = -6 + i * 4.6;
          const len = 12 + rand(i, 11) * 30;
          return (
            <path
              key={`top${i}`}
              d={`M${x} -108 q-4 ${-len / 4} 0 ${-len / 2} q4 ${-len / 4} 0 ${-len / 2}`}
              stroke={COLORS[(i + 1) % 3]}
              strokeWidth={2.2}
              fill="none"
              style={{ ...loop("sway", SWAY, 0.5 + rand(i, 12) * 0.4, "ease-in-out") }}
            />
          );
        })}
        {Array.from({ length: 40 }, (_, i) => {
          const x = -8 + rand(i, 13) * 116;
          const y = -150 + rand(i, 14) * 44;
          return (
            <rect
              key={`c${i}`}
              x={x}
              y={y}
              width={3 + rand(i, 15) * 2}
              height={4 + rand(i, 16) * 4}
              fill={COLORS[i % COLORS.length]}
              transform={`rotate(${rand(i, 17) * 180} ${x} ${y})`}
            />
          );
        })}
        {/* Ribbons hanging off its leading edge. */}
        {Array.from({ length: 26 }, (_, i) => {
          const x = -6 + i * 4.6;
          const len = 14 + rand(i, 4) * 26;
          return (
            <path
              key={i}
              d={`M${x} 78 q4 ${len / 4} 0 ${len / 2} q-4 ${len / 4} 0 ${len / 2}`}
              stroke={COLORS[i % 3]}
              strokeWidth={2.2}
              fill="none"
              style={{ ...loop("sway", SWAY, 0.5 + rand(i, 5) * 0.4, "ease-in-out") }}
            />
          );
        })}
        {Array.from({ length: 90 }, (_, i) => {
          const x = -8 + rand(i, 6) * 116;
          const y = -105 + rand(i, 7) * 200;
          return (
            <rect
              key={i}
              x={x}
              y={y}
              width={3 + rand(i, 8) * 3}
              height={5 + rand(i, 9) * 5}
              fill={COLORS[i % COLORS.length]}
              transform={`rotate(${rand(i, 10) * 180} ${x} ${y})`}
            />
          );
        })}
      </g>
    </StoryStage>
  );
}

function Defs() {
  return (
    <defs>
      <clipPath id="fn-tenth">
        <rect x={1.2} y={-3.6} width={5} height={7.6} />
      </clipPath>
      <radialGradient id="fn-smoke">
        <stop offset="0" stopColor="#F1F5F9" stopOpacity=".8" />
        <stop offset="1" stopColor="#F1F5F9" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="fn-wall" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#8A6510" />
        <stop offset=".35" stopColor="#D4A017" />
        <stop offset=".5" stopColor="#FDE68A" />
        <stop offset=".65" stopColor="#D4A017" />
        <stop offset="1" stopColor="#8A6510" />
      </linearGradient>
    </defs>
  );
}
