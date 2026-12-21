import type { CSSProperties } from "react";
import StoryStage from "./StoryStage";
import { type Acts, ON, OFF, animations, rand, route, stays, timing, stillAt } from "./storyKit";

/**
 * Theme Park's story, an act at a time (tiers III to V), every act ending with a huge bunch of balloons drifting up
 * past the camera, filling the court:
 * 1. Just the balloons.
 * 2. Clowns run riot: pies thrown and splattered, a tub of popcorn kicked over, a banana peel slipped on. Then the
 *    balloons.
 * 3. It starts with a tiny clown car honking its way on, and clown after clown climbing out of it; at the end each
 *    grabs a balloon from the car and floats off, and the balloons keep coming.
 */

const COLORS = ["#EF4444", "#F59E0B", "#FACC15", "#22C55E", "#0EA5E9", "#8B5CF6", "#EC4899", "#F97316"];

/** The big bunch: [x, y, radius, color], around (0, 0), about 200 across, packed tight. */
const BUNCH: [number, number, number, number][] = Array.from({ length: 34 }, (_, i) => {
  const a = i * 2.4;
  const d = 4 + Math.sqrt(i) * 14.5;
  return [Math.cos(a) * d, Math.sin(a) * d * 0.9, 21 + rand(i, 1) * 9, i % COLORS.length];
});

/** Where each pie lands, its thrower and when (act 2's clock; act 3 is 3 seconds later). */
const PIES: [number, number, number][] = [
  [36, 30, 1.6],
  [70, 46, 2.4],
  [26, 58, 3.1],
];

export default function ThemeParkStory({ acts }: { acts: Acts }) {
  const t = timing(acts, { 1: 1.2, 2: 4.6, 3: 9.6 }, 1.6, 0.8);
  const { track, css } = animations(`tp${acts}`, t);
  // Act 3 starts with the car; the riot comes after it.
  const d = acts === 3 ? 2.6 : 0;
  const leave = 7.9;

  // Two clowns running riot (act 3: out of the car); a third climbs out of the car and joins in.
  const start = (k: number): [number, number, number, 1 | -1] =>
    acts === 3 ? [2.2 + k * 0.35, 48, 82, 1] : k === 0 ? [0.2, -8, 70, 1] : [0.3, 108, 50, -1];
  const end = (x: number, y: number): [number, number, number, 1 | -1][] =>
    acts === 3
      ? [
          [leave - 0.4, 48, 82, 1],
          [leave + 1.2, 48 + x * 0.2, -14, 1],
        ]
      : [[t.reset.from + 0.1, x, y, x > 50 ? -1 : 1]];
  const clownA = track(
    "clownA",
    route(
      [
        start(0),
        [d + 1.3, 30, 74, 1],
        [d + 1.6, 30, 74, 1],
        [d + 2.6, 64, 78, 1],
        [d + 3.2, 64, 78, -1],
        [d + 4, 40, 86, -1],
        ...end(38, 86),
      ],
      1.6,
    ),
  );
  const clownB = track(
    "clownB",
    route(
      [
        start(1),
        [d + 1.2, 78, 60, -1],
        [d + 2.4, 78, 60, -1],
        [d + 3, 58, 66, -1],
        // Kicks over the popcorn, then slips on the banana peel.
        [d + 3.3, 58, 66, -1],
        [d + 3.9, 22, 80, -1],
        ...end(22, 80),
      ],
      1.6,
    ),
  );
  const slip = track("slip", [
    [d + 3.6, "transform:rotate(0)"],
    [d + 3.75, "transform:rotate(-80deg)"],
    [d + 4.3, "transform:rotate(-80deg)"],
    [d + 4.5, "transform:rotate(0)"],
  ]);
  const clownC = track(
    "clownC",
    route(
      [
        [2.9, 48, 82, -1],
        [4.2, 14, 40, -1],
        [5, 14, 40, 1],
        [6, 60, 30, 1],
        [leave - 0.4, 48, 82, -1],
        [leave + 1.2, 40, -14, -1],
      ],
      1.6,
    ),
  );

  const pie = (k: number) => {
    const [x, y, when] = PIES[k];
    const from: [number, number] = k === 1 ? [78, 50] : [30, 64];
    return track(`pie${k}`, [
      [d + when - 0.01, `${OFF};transform:translate(${from[0]}px,${from[1]}px) rotate(0)`],
      [d + when, `${ON};transform:translate(${from[0]}px,${from[1]}px) rotate(0)`],
      [d + when + 0.4, `${ON};transform:translate(${x}px,${y}px) rotate(400deg)`],
      [d + when + 0.41, `${OFF};transform:translate(${x}px,${y}px) rotate(400deg)`],
    ]);
  };
  const splat = (k: number) => track(`splat${k}`, stays(d + PIES[k][2] + 0.4, t, 0.08));
  const popcorn = track("popcorn", stays(d + 3.3, t, 0.15));
  const tub = track("tub", [
    ...stays(d + 0.1, t, 0.2, "transform:rotate(0)").slice(0, 2),
    [d + 3.3, `${ON};transform:rotate(0)`],
    [d + 3.45, `${ON};transform:rotate(-100deg)`],
    [t.reset.from, `${ON};transform:rotate(-100deg)`],
    [t.reset.to, `${OFF};transform:rotate(-100deg)`],
  ]);
  const peel = track("peel", stays(d + 1, t, 0.2));

  // The car: honks its way on, stops, and drives off once everyone's out.
  const car = track("car", [
    [0.2, `${OFF};transform:translate(-20px,84px)`],
    [0.21, `${ON};transform:translate(-20px,84px)`],
    [1.8, `${ON};transform:translate(48px,84px)`],
    [1.9, `${ON};transform:translate(48px,83px)`],
    [2, `${ON};transform:translate(48px,84px)`],
    [leave, `${ON};transform:translate(48px,84px)`],
    [leave + 1.1, `${ON};transform:translate(120px,84px)`],
    [leave + 1.11, `${OFF};transform:translate(120px,84px)`],
  ]);
  const honk = track("honk", [
    [0.2, OFF],
    [0.6, ON],
    [0.9, OFF],
    [1.2, ON],
    [1.5, OFF],
  ]);
  // Each clown's own balloon, when they float off.
  const lift = track("lift", [
    [leave - 0.4, OFF],
    [leave - 0.3, ON],
    [leave + 1.2, ON],
    [leave + 1.21, OFF],
  ]);

  const bunch = track("bunch", [
    [t.pass, "transform:translate(-40px,190px) rotate(-6deg)"],
    [t.pass + 1.6, "transform:translate(150px,-100px) rotate(6deg)"],
  ]);

  const riot = acts >= 2;
  return (
    <StoryStage css={css} still={stillAt("theme-park", acts, t)}>
      <Defs />
      {riot && (
        <>
          {/* What the riot leaves: pie splats, spilt popcorn, a banana peel. */}
          {PIES.map(([x, y], k) => (
            <g key={k} transform={`translate(${x} ${y})`} style={splat(k)}>
              <Splat k={k} />
            </g>
          ))}
          <g transform="translate(52 66)" style={popcorn}>
            {Array.from({ length: 22 }, (_, i) => (
              <circle
                key={i}
                cx={-4 - rand(i, 1) * 18}
                cy={(rand(i, 2) - 0.4) * 10}
                r={0.9 + rand(i, 3) * 0.5}
                fill={i % 4 ? "#FEF9C3" : "#FDE68A"}
                stroke="#EAB308"
                strokeWidth={0.15}
              />
            ))}
          </g>
          <g transform="translate(58 67)">
            <g style={tub}>
              <Tub />
            </g>
          </g>
          <g transform="translate(24 79)" style={peel}>
            <path d="M0 0 Q-3 -2 -4 1 Q-2 0 0 0 Q-1 -3 1 -4 Q0.5 -1 0 0 Q3 -2 4 1 Q2 0 0 0Z" fill="#FACC15" />
          </g>
          {PIES.map((_, k) => (
            <g key={k} style={pie(k)}>
              <ellipse rx={2.2} ry={1.1} fill="#FEF3C7" stroke="#D97706" strokeWidth={0.4} />
            </g>
          ))}
          <g style={clownA}>
            <Clown suit="#8B5CF6" dots="#FACC15" hair="#F97316" />
            {acts === 3 && <Balloon style={lift} color="#EF4444" />}
          </g>
          <g style={clownB}>
            <g style={{ ...slip, transformBox: "fill-box", transformOrigin: "50% 100%" }}>
              <Clown suit="#0EA5E9" dots="#F472B6" hair="#22C55E" />
            </g>
            {acts === 3 && <Balloon style={lift} color="#FACC15" />}
          </g>
        </>
      )}
      {acts === 3 && (
        <>
          <g style={clownC}>
            <Clown suit="#EF4444" dots="#FFFFFF" hair="#3B82F6" />
            <Balloon style={lift} color="#22C55E" />
          </g>
          <g style={car}>
            <Car honk={honk} />
          </g>
        </>
      )}

      {/* The big bunch of balloons, drifting up past the camera. */}
      <g style={bunch}>
        {BUNCH.map(([x, y, r], i) => (
          <path
            key={`s${i}`}
            d={`M${x} ${y + r} Q${x * 0.5 + 6} ${y + r + 40} 0 140`}
            stroke="#E5E7EB"
            strokeWidth={0.8}
            fill="none"
          />
        ))}
        {BUNCH.map(([x, y, r, c], i) => (
          <g key={i} transform={`translate(${x} ${y})`}>
            <ellipse rx={r * 0.88} ry={r} fill={COLORS[c]} />
            <ellipse rx={r * 0.88} ry={r} fill="url(#tp-shade)" />
            <ellipse cx={-r * 0.32} cy={-r * 0.42} rx={r * 0.18} ry={r * 0.28} fill="#fff" opacity={0.55} />
            <path d={`M-2 ${r - 0.5} L2 ${r - 0.5} L0 ${r + 3}Z`} fill={COLORS[c]} />
          </g>
        ))}
      </g>
    </StoryStage>
  );
}

/** A clown, feet at (0, 0), about 20 tall, facing right: big shoes, a polka-dot suit, a ruff, a red nose. */
function Clown({ suit, dots, hair }: { suit: string; dots: string; hair: string }) {
  return (
    <g transform="scale(1.3)">
      <ellipse cy={0.3} rx={4.2} ry={0.8} fill="#000" opacity={0.2} />
      <path d="M-3.6 0 Q-3.8 -1.6 -1.2 -1.6 H-0.4 V0Z M0.4 0 V-1.6 H1.6 Q4.6 -1.6 4.4 0Z" fill="#DC2626" />
      <path d="M-3.4 -1.4 Q-4 -8.6 -1.8 -9.6 H1.8 Q4 -8.6 3.4 -1.4 H0.5 L0 -4 L-0.5 -1.4Z" fill={suit} />
      {[
        [-1.8, -3],
        [1.8, -3.4],
        [-1.2, -6.6],
        [1.4, -7.2],
        [0, -5],
      ].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={0.55} fill={dots} />
      ))}
      <path d="M-2.6 -9.4 L-1.6 -10.6 L-0.6 -9.6 L0.4 -10.7 L1.4 -9.6 L2.4 -10.6 L2.9 -9.3Z" fill="#FFFFFF" />
      <circle cx={-2.4} cy={-11.4} r={1.1} fill={hair} />
      <circle cx={2.6} cy={-11.6} r={1.1} fill={hair} />
      <circle cx={0.2} cy={-11.8} r={1.8} fill="#FFFFFF" />
      <circle cx={1.9} cy={-11.6} r={0.62} fill="#EF4444" />
      <path d="M-0.6 -10.8 Q0.6 -10 1.4 -10.6" stroke="#DC2626" strokeWidth={0.3} fill="none" />
      <circle cx={0.8} cy={-12.4} r={0.2} fill="#1C1917" />
      <path d="M-0.6 -13.4 L0.4 -15.6 L1.2 -13.4Z" fill={dots} />
    </g>
  );
}

/** A clown's balloon on its string, over his head. */
function Balloon({ style, color }: { style: CSSProperties; color: string }) {
  return (
    <g style={style}>
      <path d="M1 -14 Q3 -18 2 -22" stroke="#F5F5F4" strokeWidth={0.25} fill="none" />
      <ellipse cx={2} cy={-25} rx={2.6} ry={3.1} fill={color} />
      <ellipse cx={1.2} cy={-26.2} rx={0.6} ry={0.9} fill="#fff" opacity={0.5} />
    </g>
  );
}

/** A tub of popcorn standing on the floor, its foot at (0, 0) (it tips over about that point). */
function Tub() {
  return (
    <g>
      <path d="M-2.4 -6 L-1.8 0 H1.8 L2.4 -6Z" fill="#FFFFFF" />
      <path
        d="M-2.2 -6 L-1.9 -3 H-1.1 L-1.3 -6Z M-0.4 -6 L-0.3 0 H0.3 L0.4 -6Z M1.3 -6 L1.1 -3 H1.9 L2.2 -6Z"
        fill="#EF4444"
      />
      <circle cx={-1.2} cy={-6.6} r={1} fill="#FEF9C3" />
      <circle cx={0.4} cy={-7} r={1.1} fill="#FEF9C3" />
      <circle cx={1.6} cy={-6.5} r={0.9} fill="#FDE68A" />
    </g>
  );
}

/** A pie in the face's worth on the floor. */
function Splat({ k }: { k: number }) {
  return (
    <g transform={`rotate(${k * 70})`}>
      <path
        d="M-4 -1 Q-5 -4 -2 -3.4 Q-1 -6 1.4 -4 Q4.6 -5 4 -1.6 Q6.4 0.6 3.4 2 Q3.2 5 0 3.6 Q-2.6 5.6 -3.4 2.4 Q-6.6 1.6 -4 -1Z"
        fill="#FFFBEB"
        stroke="#FDE68A"
        strokeWidth={0.3}
      />
      <circle cx={-6} cy={-3} r={0.8} fill="#FFFBEB" />
      <circle cx={5.6} cy={3.6} r={0.6} fill="#FFFBEB" />
      <circle cx={0.6} cy={-0.2} r={1.1} fill="#F472B6" opacity={0.85} />
    </g>
  );
}

/** A tiny clown car, its wheels' bottom at (0, 0), facing right, honking. */
function Car({ honk }: { honk: CSSProperties }) {
  return (
    <g>
      <ellipse cy={0.3} rx={9} ry={1} fill="#000" opacity={0.2} />
      <path d="M-8 -2 Q-8.4 -6 -5 -6.4 L-3 -10 H3.4 L5.6 -6.4 Q8.6 -6 8.4 -2Z" fill="#EF4444" />
      <path d="M-2.4 -9.2 H0.4 V-6.6 H-4Z M1.2 -9.2 H3 L4.6 -6.6 H1.2Z" fill="#BAE6FD" />
      <circle cx={-4.6} cy={-1.8} r={1.9} fill="#1C1917" />
      <circle cx={4.6} cy={-1.8} r={1.9} fill="#1C1917" />
      <circle cx={-4.6} cy={-1.8} r={0.7} fill="#FACC15" />
      <circle cx={4.6} cy={-1.8} r={0.7} fill="#FACC15" />
      <circle cx={8.2} cy={-4.4} r={0.6} fill="#FEF08A" />
      <g style={honk}>
        <path
          d="M10 -6 L12.4 -7.6 M10.4 -4.4 H13 M10 -2.8 L12.4 -1.4"
          stroke="#1C1917"
          strokeWidth={0.4}
          strokeLinecap="round"
        />
      </g>
    </g>
  );
}

function Defs() {
  return (
    <defs>
      <radialGradient id="tp-shade" cx=".35" cy=".3" r=".8">
        <stop offset=".5" stopColor="#000" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity=".28" />
      </radialGradient>
    </defs>
  );
}
