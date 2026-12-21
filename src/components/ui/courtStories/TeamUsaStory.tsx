import type { CSSProperties } from "react";
import StoryStage from "./StoryStage";
import { type Acts, ON, OFF, animations, rand, timing, type Cycle, STILL_BEFORE } from "./storyKit";

/** A star's glint (held stops so glints start all through the turn). */
const GLINT: Cycle = [
  [0, "opacity:0"],
  [0.175, "opacity:0"],
  [0.35, "opacity:0"],
  [0.525, "opacity:0"],
  [0.7, "opacity:0"],
  [0.8, "opacity:1"],
  [1, "opacity:0"],
];

/**
 * Team USA's story, an act at a time (tiers III to V), every act ending with a giant push broom sweeping the court
 * clean, close to the camera:
 * 1. Just the broom.
 * 2. Gold, silver and bronze medals rain down onto the court; then the broom pushes every one of them off it.
 * 3. A custodian walks out, takes one look at the medals everywhere, shakes his head and goes for his broom.
 */

const METALS = [
  ["#FFF3B0", "#F5C518", "#A16207"],
  ["#FFFFFF", "#CBD5E1", "#64748B"],
  ["#FED7AA", "#C2773A", "#7C2D12"],
] as const;

const MEDALS = Array.from({ length: 18 }, (_, i) => ({
  x: 8 + rand(i, 1) * 84,
  y: 22 + rand(i, 2) * 70,
  turn: (rand(i, 3) - 0.5) * 70,
  metal: i % 3,
}));

/** The broom: from off the left to off the right; its bristles' front edge is 42 ahead of where it is. */
const FROM = -62;
const TO = 178;
const FRONT = 42;
const CROSS = 1.8;

export default function TeamUsaStory({ acts }: { acts: Acts }) {
  const t = timing(acts, { 1: 1.2, 2: 3.3, 3: 7.6 }, CROSS, CROSS / 2);
  const { track, loop, css } = animations(`us${acts}`, t);
  const front = (at: number) => FROM + FRONT + ((TO - FROM) * (at - t.pass)) / CROSS;
  const reaches = (x: number) => t.pass + ((x - 3 - FROM - FRONT) * CROSS) / (TO - FROM);

  const medal = (i: number) => {
    const m = MEDALS[i];
    const at = 0.3 + i * 0.11;
    const hit = reaches(m.x);
    const end = t.pass + CROSS;
    const pos = (x: number, y: number, turn: number) => `transform:translate(${x}px,${y}px) rotate(${turn}deg)`;
    return track(`medal${i}`, [
      [at, `${OFF};${pos(m.x, -12, m.turn - 180)}`],
      [at + 0.01, `${ON};${pos(m.x, -12, m.turn - 180)}`],
      [at + 0.55, `${ON};${pos(m.x, m.y, m.turn)}`],
      [at + 0.68, `${ON};${pos(m.x, m.y - 2.5, m.turn + 12)}`],
      [at + 0.8, `${ON};${pos(m.x, m.y, m.turn)}`],
      [hit, `${ON};${pos(m.x, m.y, m.turn)}`],
      // Pushed along in front of the bristles, tumbling, and off the court.
      [end, `${ON};${pos(front(end) + 3, m.y + (rand(i, 4) - 0.5) * 8, m.turn + 300)}`],
      [end + 0.01, `${OFF};${pos(front(end) + 3, m.y, m.turn)}`],
    ]);
  };

  // The custodian: walks in from the right, stops, shakes his head, and walks off to the left for his broom.
  const walker = track("custodian", [
    [3.2, `${OFF};transform:translate(112px,70px) scale(1,1)`],
    [3.21, `${ON};transform:translate(112px,70px) scale(1,1)`],
    [4.6, `${ON};transform:translate(62px,70px) scale(1,1)`],
    [6, `${ON};transform:translate(62px,70px) scale(1,1)`],
    [6.01, `${ON};transform:translate(62px,70px) scale(-1,1)`],
    [7.3, `${ON};transform:translate(-14px,70px) scale(-1,1)`],
    [7.31, `${OFF};transform:translate(-14px,70px) scale(-1,1)`],
  ]);
  const head = track("shake", [
    [4.7, "transform:rotate(0)"],
    [4.9, "transform:rotate(-14deg)"],
    [5.1, "transform:rotate(12deg)"],
    [5.3, "transform:rotate(-12deg)"],
    [5.5, "transform:rotate(10deg)"],
    [5.7, "transform:rotate(0)"],
  ]);
  const step = (k: 0 | 1) =>
    track(`step${k}`, [
      [0, "transform:rotate(0)"],
      ...Array.from({ length: 10 }, (_, j): [number, string] => [
        3.2 + j * 0.14,
        `transform:rotate(${(j + k) % 2 ? 22 : -22}deg)`,
      ]),
      [4.6, "transform:rotate(0)"],
      [6, "transform:rotate(0)"],
      ...Array.from({ length: 9 }, (_, j): [number, string] => [
        6.05 + j * 0.14,
        `transform:rotate(${(j + k) % 2 ? 22 : -22}deg)`,
      ]),
      [7.3, "transform:rotate(0)"],
    ]);

  const broom = track("broom", [
    [t.pass, `transform:translate(${FROM}px,0)`],
    [t.pass + CROSS, `transform:translate(${TO}px,0)`],
  ]);

  return (
    <StoryStage css={css} still={t.pass - STILL_BEFORE}>
      <Defs />
      {acts >= 2 &&
        MEDALS.map((m, i) => (
          <g key={i} style={medal(i)}>
            <Medal metal={m.metal} glint={loop("glint", GLINT, 1.4 + (i % 5) * 0.3, "linear", (i % 7) * 0.3)} />
          </g>
        ))}
      {acts === 3 && (
        <g style={walker}>
          <Custodian head={head} legs={[step(0), step(1)]} />
        </g>
      )}
      {/* The broom, close to the camera, pushing everything before it. */}
      <g style={broom}>
        <g transform="translate(0 0)">
          {/* The handle, off up to the left. */}
          <path d="M-2 46 L-150 -70" stroke="url(#us-wood)" strokeWidth={9} strokeLinecap="round" />
          {/* Bristles: a dense brush along the head's front, dust kicked up ahead of them. */}
          <rect x={6} y={-30} width={36} height={160} fill="url(#us-bristle)" />
          <rect x={6} y={-30} width={36} height={160} fill="url(#us-bristles)" opacity={0.55} />
          <g filter="url(#us-dust)">
            {Array.from({ length: 9 }, (_, i) => (
              <ellipse key={i} cx={46 + rand(i, 5) * 6} cy={-10 + i * 15} rx={6} ry={8} fill="#E7E0D3" opacity={0.5} />
            ))}
          </g>
          {/* The head: a long block of varnished wood with a red, white and blue stripe. */}
          <rect x={-8} y={-30} width={16} height={160} rx={2} fill="url(#us-head)" />
          <rect x={-8} y={-30} width={3} height={160} fill="#B31942" />
          <rect x={-5} y={-30} width={2} height={160} fill="#F8FAFC" />
          <rect x={-3} y={-30} width={3} height={160} fill="#0A3161" />
          <rect x={-6} y={40} width={12} height={12} rx={2} fill="#64748B" />
        </g>
      </g>
    </StoryStage>
  );
}

/** A medal on its ribbon, about 9 long, its middle at (0, 0); `glint` is its glint's little loop. */
function Medal({ metal, glint }: { metal: 0 | 1 | 2 | number; glint: CSSProperties }) {
  const [hi, mid, lo] = METALS[metal];
  return (
    <g>
      <path d="M-2.2 -6.8 L-0.2 -1.6 L0.2 -1.6 L-1 -6.8Z" fill="#B31942" />
      <path d="M2.2 -6.8 L0.2 -1.6 L-0.2 -1.6 L1 -6.8Z" fill="#0A3161" />
      <path d="M-1 -6.8 L0 -2.4 L1 -6.8Z" fill="#F8FAFC" />
      <circle r={2.8} fill={mid} stroke={lo} strokeWidth={0.35} />
      <circle r={2} fill="none" stroke={hi} strokeWidth={0.25} opacity={0.8} />
      <path
        d="M0 -1.25 L0.37 -0.4 L1.2 -0.38 L0.55 0.17 L0.75 1.05 L0 0.55 L-0.75 1.05 L-0.55 0.17 L-1.2 -0.38 L-0.37 -0.4Z"
        fill={lo}
        opacity={0.7}
      />
      <path d="M-1 -1.6 L-0.6 -1.3 L-1 -1 L-1.4 -1.3Z" fill="#fff" style={glint} />
    </g>
  );
}

/** A custodian in a cap and blue coveralls, feet at (0, 0), about 15 tall, facing left. */
function Custodian({ head, legs }: { head: CSSProperties; legs: CSSProperties[] }) {
  return (
    <g>
      <ellipse cy={0.3} rx={4} ry={0.8} fill="#000" opacity={0.2} />
      {legs.map((style, k) => (
        <g key={k} transform="translate(0 -6)">
          <g style={style}>
            <path d="M-0.9 0 H0.9 L0.8 5.4 H-0.8Z" fill={k ? "#1E3A8A" : "#1D4ED8"} />
            <path d="M-1.6 5.2 H0.9 V6 H-1.6Z" fill="#1C1917" />
          </g>
        </g>
      ))}
      <path d="M-2.4 -6 Q-2.8 -11.5 -1.6 -12.4 H1.6 Q2.8 -11.5 2.4 -6Z" fill="#1D4ED8" />
      <rect x={-1.6} y={-11.6} width={3.2} height={2.6} rx={0.4} fill="#3B82F6" />
      <path d="M-1.8 -11.2 Q-3.6 -9 -3 -7" stroke="#1D4ED8" strokeWidth={1.1} fill="none" strokeLinecap="round" />
      <g transform="translate(0 -12.6)">
        <g style={{ ...head, transformBox: "fill-box", transformOrigin: "50% 100%" }}>
          <circle cx={0} cy={-1.9} r={1.9} fill="#C68B59" />
          <path d="M-2.1 -2.4 Q-2 -4.6 0 -4.6 Q2 -4.6 2.1 -2.4Z" fill="#B31942" />
          <path d="M-2.1 -2.5 H-3.8 Q-3.6 -2 -2 -2Z" fill="#B31942" />
          <circle cx={-1} cy={-1.8} r={0.22} fill="#1C1917" />
        </g>
      </g>
    </g>
  );
}

function Defs() {
  return (
    <defs>
      <linearGradient id="us-wood" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#D4A373" />
        <stop offset="1" stopColor="#8B5A2B" />
      </linearGradient>
      <linearGradient id="us-head" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#7A4A22" />
        <stop offset=".5" stopColor="#B07A45" />
        <stop offset="1" stopColor="#6B3F1C" />
      </linearGradient>
      <pattern id="us-bristles" width="36" height="1.4" patternUnits="userSpaceOnUse">
        <rect width="36" height="1.4" fill="#2A2522" />
        <rect y="0.2" width="36" height="0.7" fill="#4A403A" />
      </pattern>
      <linearGradient id="us-bristle" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#1C1917" />
        <stop offset=".75" stopColor="#3F3732" />
        <stop offset="1" stopColor="#57504A" stopOpacity=".85" />
      </linearGradient>
      <filter id="us-dust" x="-50%" y="-20%" width="200%" height="140%">
        <feGaussianBlur stdDeviation="3" />
      </filter>
    </defs>
  );
}
