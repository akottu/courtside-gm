import type { CSSProperties } from "react";
import StoryStage from "./StoryStage";
import { type Acts, ON, OFF, animations, rand, timing, type Cycle, STILL_BEFORE } from "./storyKit";
import type { Stops } from "./storyKeyframes";

/** A chip flying off the chisel, eased out by hand (stops every quarter). */
const CHIP: Cycle = [
  [0, "transform:translate(calc(var(--cx) * 0),calc(var(--cy) * 0)) scale(1);opacity:1"],
  [0.25, "transform:translate(calc(var(--cx) * 0.378),calc(var(--cy) * 0.378)) scale(0.773);opacity:0.622"],
  [0.5, "transform:translate(calc(var(--cx) * 0.685),calc(var(--cy) * 0.685)) scale(0.589);opacity:0.315"],
  [0.75, "transform:translate(calc(var(--cx) * 0.907),calc(var(--cy) * 0.907)) scale(0.456);opacity:0.093"],
  [1, "transform:translate(calc(var(--cx) * 1),calc(var(--cy) * 1)) scale(0.4);opacity:0"],
];
/** Dust blowing off the statue. */
const BLOW: Cycle = [
  [0, "transform:scale(.6);opacity:.2"],
  [0.5, "transform:scale(1.2);opacity:1"],
  [1, "transform:scale(.6);opacity:.2"],
];

/**
 * Marble's story, an act at a time (tiers III to V), every act ending with a wrecking ball swinging through, so close
 * to the camera that it fills the court:
 * 1. Just the ball.
 * 2. Three blocks of marble drop onto the court and are chiseled into statues of players shooting. Then the ball
 *    smashes them to pieces.
 * 3. A sculptor carves them one by one and steps back to admire them; then a worker in a hard hat comes out blowing
 *    his whistle, the sculptor runs for it, and in comes the ball.
 */

/** Where each statue stands (the foot of its pedestal). */
const SPOTS: [number, number][] = [
  [24, 64],
  [50, 54],
  [76, 64],
];
/** The ball swings from a pivot far above the court, through its middle; R is its radius. */
const PIVOT: [number, number] = [50, -260];
const ARM = 310;
const SWING = 40;
const R = 82;
const CROSS = 1.4;

export default function MarbleStory({ acts }: { acts: Acts }) {
  const t = timing(acts, { 1: 1.2, 2: 4.6, 3: 8.4 }, CROSS, CROSS / 2);
  const { track, loop, css } = animations(`mb${acts}`, t);
  const sculptor = acts === 3;
  // When each block is carved: by the sculptor in act 3, on its own in act 2.
  const carve = (k: number) => (sculptor ? 2 + k * 1.5 : 1.5 + k * 0.6);
  const CARVE = sculptor ? 1 : 0.8;
  // When the ball's leading edge reaches a statue (it swings at an even pace).
  const hits = (x: number) => {
    const deg = (Math.asin((x - 8 - R - PIVOT[0]) / ARM) * 180) / Math.PI;
    return t.pass + ((deg + SWING) / (2 * SWING)) * CROSS;
  };

  const block = (k: number) => {
    const [x, y] = SPOTS[k];
    const drop = 0.3 + k * 0.3;
    return track(`block${k}`, [
      [drop, `${OFF};transform:translate(${x}px,${y - 60}px)`],
      [drop + 0.01, `${ON};transform:translate(${x}px,${y - 60}px)`],
      [drop + 0.35, `${ON};transform:translate(${x}px,${y}px)`],
      [drop + 0.42, `${ON};transform:translate(${x}px,${y - 1.2}px)`],
      [drop + 0.5, `${ON};transform:translate(${x}px,${y}px)`],
      [carve(k) + CARVE * 0.3, `${ON};transform:translate(${x}px,${y}px)`],
      [carve(k) + CARVE, `${OFF};transform:translate(${x}px,${y}px)`],
    ]);
  };
  const statue = (k: number) => {
    const hit = hits(SPOTS[k][0]);
    return track(`statue${k}`, [
      [carve(k) + CARVE * 0.3, OFF],
      [carve(k) + CARVE, ON],
      [hit, ON],
      [hit + 0.02, OFF],
    ]);
  };
  const chips = (k: number) =>
    track(`chips${k}`, [
      [carve(k), OFF],
      [carve(k) + 0.05, ON],
      [carve(k) + CARVE, ON],
      [carve(k) + CARVE + 0.05, OFF],
    ]);
  const shard = (k: number, j: number) => {
    const hit = hits(SPOTS[k][0]);
    const [x, y] = SPOTS[k];
    const dx = 20 + rand(k * 9 + j, 1) * 40;
    const dy = -14 - rand(k * 9 + j, 2) * 26;
    const turn = (rand(k * 9 + j, 3) - 0.3) * 600;
    return track(`shard${k}-${j}`, [
      [hit, `${OFF};transform:translate(${x}px,${y - 12}px) rotate(0)`],
      [hit + 0.01, `${ON};transform:translate(${x}px,${y - 12}px) rotate(0)`],
      [hit + 0.7, `${OFF};transform:translate(${x + dx}px,${y - 8 + dy + 30}px) rotate(${turn}deg)`],
    ]);
  };

  // The sculptor: walks to each block, chisels it, steps back to admire his work, then runs when the whistle goes.
  const walk: Stops = [[1.2, `${OFF};transform:translate(-8px,70px) scale(1,1)`]];
  let at = 1.21;
  walk.push([at, `${ON};transform:translate(-8px,70px) scale(1,1)`]);
  SPOTS.forEach(([x, y], k) => {
    walk.push([carve(k) - 0.05, `${ON};transform:translate(${x - 7}px,${y + 2}px) scale(1,1)`]);
    walk.push([carve(k) + CARVE, `${ON};transform:translate(${x - 7}px,${y + 2}px) scale(1,1)`]);
    at = carve(k) + CARVE;
  });
  walk.push([at + 0.5, `${ON};transform:translate(60px,84px) scale(-1,1)`]);
  walk.push([7, `${ON};transform:translate(60px,84px) scale(-1,1)`]);
  walk.push([7.1, `${ON};transform:translate(60px,80px) scale(-1,1)`]);
  walk.push([7.2, `${ON};transform:translate(60px,84px) scale(1,1)`]);
  walk.push([7.9, `${ON};transform:translate(-14px,88px) scale(1,1)`]);
  walk.push([7.91, `${OFF};transform:translate(-14px,88px) scale(1,1)`]);
  const artist = track("sculptor", walk);
  const chisel = track("chisel", [
    [0, "transform:rotate(0)"],
    ...SPOTS.flatMap((_, k): [number, string][] =>
      Array.from({ length: 6 }, (_, j): [number, string] => [
        carve(k) + j * (CARVE / 6),
        `transform:rotate(${j % 2 ? -50 : 0}deg)`,
      ]),
    ),
    [at, "transform:rotate(0)"],
  ]);
  const worker = track("worker", [
    [6.3, `${OFF};transform:translate(112px,82px) scale(-1,1)`],
    [6.31, `${ON};transform:translate(112px,82px) scale(-1,1)`],
    [6.9, `${ON};transform:translate(86px,82px) scale(-1,1)`],
    [7.6, `${ON};transform:translate(86px,82px) scale(-1,1)`],
    [7.61, `${ON};transform:translate(86px,82px) scale(1,1)`],
    [8.1, `${ON};transform:translate(114px,82px) scale(1,1)`],
    [8.11, `${OFF};transform:translate(114px,82px) scale(1,1)`],
  ]);
  const whistle = track("whistle", [
    [6.9, OFF],
    [6.95, ON],
    [7.55, ON],
    [7.6, OFF],
  ]);

  const ball = track("ball", [
    [t.pass, `transform:rotate(${SWING}deg)`],
    [t.pass + CROSS, `transform:rotate(${-SWING}deg)`],
  ]);

  return (
    <StoryStage css={css} still={t.pass - STILL_BEFORE}>
      <Defs />
      {acts >= 2 &&
        SPOTS.map(([x, y], k) => (
          <g key={k}>
            <g style={block(k)}>
              <g transform="scale(1.45)">
                <Block />
              </g>
            </g>
            <g transform={`translate(${x} ${y})`}>
              <g style={statue(k)}>
                <g transform="scale(1.5)">
                  <Statue flip={k === 2} />
                </g>
              </g>
              <g transform="translate(-5 -13)" style={chips(k)}>
                {Array.from({ length: 7 }, (_, j) => (
                  <path
                    key={j}
                    d="M0 0 L1 -0.4 L0.6 0.7Z"
                    fill="#F5F5F4"
                    stroke="#A8A29E"
                    strokeWidth={0.1}
                    style={
                      {
                        "--cx": `${(rand(j, 7) - 0.5) * 14}px`,
                        "--cy": `${-2 - rand(j, 8) * 9}px`,
                        ...loop("chip", CHIP, 0.3 + rand(j, 9) * 0.2, "linear", rand(j, 10) * 0.4),
                      } as CSSProperties
                    }
                  />
                ))}
              </g>
            </g>
            {Array.from({ length: 7 }, (_, j) => (
              <g key={j} style={shard(k, j)}>
                <path
                  d={`M0 0 L${1.6 + rand(j, 4) * 2} ${-0.6 - rand(j, 5)} L${1 + rand(j, 6) * 1.6} 2 Z`}
                  fill="url(#mb-stone)"
                  stroke="#78716C"
                  strokeWidth={0.12}
                />
              </g>
            ))}
          </g>
        ))}
      {sculptor && (
        <>
          <g style={artist}>
            <g transform="scale(1.2)">
              <Sculptor chisel={chisel} />
            </g>
          </g>
          <g style={worker}>
            <g transform="scale(1.2)">
              <Worker whistle={whistle} blow={loop("blow", BLOW, 0.2)} />
            </g>
          </g>
        </>
      )}

      {/* The wrecking ball, swinging through close to the camera. */}
      <g transform={`translate(${PIVOT[0]} ${PIVOT[1]})`}>
        <g style={ball}>
          <path d={`M0 0 V${ARM - R - 6}`} stroke="#3F3F46" strokeWidth={7} strokeDasharray="7 3" />
          <path d={`M0 0 V${ARM - R - 6}`} stroke="#71717A" strokeWidth={3} strokeDasharray="7 3" />
          <rect x={-9} y={ARM - R - 14} width={18} height={12} rx={3} fill="#27272A" />
          <circle cx={0} cy={ARM} r={R} fill="url(#mb-iron)" />
          <circle cx={0} cy={ARM} r={R} fill="none" stroke="#09090B" strokeWidth={2} />
        </g>
      </g>
    </StoryStage>
  );
}

/** A rough block of marble, its foot at (0, 0). */
function Block() {
  return (
    <g>
      <ellipse cy={0.3} rx={6} ry={1} fill="#000" opacity={0.18} />
      <path d="M-5 0 L-5.3 -13 L-1 -13.6 L5.2 -12.8 L5 0Z" fill="url(#mb-stone)" stroke="#A8A29E" strokeWidth={0.25} />
      <path d="M-3 -9 L1 -6 M2 -11 L3.4 -8" stroke="#A8A29E" strokeWidth={0.2} fill="none" />
    </g>
  );
}

/** A marble statue of a player rising up to shoot, on a pedestal, its foot at (0, 0). */
function Statue({ flip }: { flip: boolean }) {
  return (
    <g transform={flip ? "scale(-1 1)" : undefined}>
      <ellipse cy={0.3} rx={6} ry={1} fill="#000" opacity={0.18} />
      <path d="M-4.5 0 V-3 H4.5 V0Z" fill="url(#mb-stone)" stroke="#A8A29E" strokeWidth={0.25} />
      <path d="M-5 -3 H5 V-3.8 H-5Z" fill="#E7E5E4" stroke="#A8A29E" strokeWidth={0.2} />
      <g fill="url(#mb-stone)" stroke="#A8A29E" strokeWidth={0.22} strokeLinejoin="round">
        {/* Legs, rising off the pedestal. */}
        <path d="M-1.6 -3.8 L-1.2 -8.8 L0 -8.8 L-0.4 -3.8Z" />
        <path d="M0.6 -3.8 L0.2 -8.8 L1.4 -8.8 L1.8 -4.6 L2.4 -3.8Z" />
        {/* Body and head. */}
        <path d="M-1.6 -8.6 Q-1.9 -12.4 -0.8 -13.2 H1.2 Q2 -12.4 1.6 -8.6Z" />
        <circle cx={0.3} cy={-14.4} r={1.15} />
        {/* Arms up, ball over the head. */}
        <path d="M-0.7 -12.8 L-0.6 -16.8 L0.2 -16.8 L0.2 -12.8Z" />
        <path d="M0.9 -12.8 L1.6 -16.6 L2.3 -16.4 L1.6 -12.6Z" />
        <circle cx={0.9} cy={-17.9} r={1.35} />
      </g>
      <path d="M-0.2 -11.5 Q0.4 -10.5 1 -11.6" stroke="#A8A29E" strokeWidth={0.15} fill="none" />
    </g>
  );
}

/** A sculptor in a beret and smock, mallet in hand, feet at (0, 0), facing right. */
function Sculptor({ chisel }: { chisel: CSSProperties }) {
  return (
    <g>
      <ellipse cy={0.3} rx={3.4} ry={0.7} fill="#000" opacity={0.2} />
      <path d="M-1.4 -5 H-0.2 V0 H-1.4Z M0.3 -5 H1.5 V0 H0.3Z" fill="#44403C" />
      <path
        d="M-2.4 -4.4 Q-2.8 -10 -1.6 -10.8 H1.6 Q2.8 -10 2.4 -4.4Z"
        fill="#FAFAF9"
        stroke="#D6D3D1"
        strokeWidth={0.2}
      />
      <circle cx={0.3} cy={-12.2} r={1.5} fill="#E8B890" />
      <path d="M-1.4 -12.9 Q-1 -14.6 1 -14.4 Q2.6 -14 2 -12.8Z" fill="#1C1917" />
      <circle cx={1.3} cy={-12.3} r={0.18} fill="#1C1917" />
      <g transform="translate(1.6 -9)">
        <g style={chisel}>
          <path d="M0 0 L3.2 -1.6" stroke="#E8B890" strokeWidth={0.9} strokeLinecap="round" />
          <rect x={2.6} y={-3.3} width={1.4} height={2.6} rx={0.3} fill="#7C4A21" />
        </g>
      </g>
    </g>
  );
}

/** A worker in a hard hat and safety vest, blowing a whistle, feet at (0, 0), facing right. */
function Worker({ whistle, blow }: { whistle: CSSProperties; blow: CSSProperties }) {
  return (
    <g>
      <ellipse cy={0.3} rx={3.4} ry={0.7} fill="#000" opacity={0.2} />
      <path d="M-1.4 -5 H-0.2 V0 H-1.4Z M0.3 -5 H1.5 V0 H0.3Z" fill="#1E3A8A" />
      <path d="M-2.4 -4.6 Q-2.8 -10 -1.6 -10.8 H1.6 Q2.8 -10 2.4 -4.6Z" fill="#F97316" />
      <path d="M-2.2 -7 H2.2 V-6.2 H-2.2Z" fill="#FDE047" />
      <circle cx={0.3} cy={-12.2} r={1.5} fill="#A0673F" />
      <path d="M-1.6 -12.6 Q-1.4 -14.9 0.4 -14.9 Q2.2 -14.9 2.2 -12.6Z" fill="#FACC15" />
      <rect x={-2} y={-12.8} width={4.8} height={0.6} rx={0.3} fill="#EAB308" />
      <rect x={1.6} y={-11.9} width={1.2} height={0.6} rx={0.2} fill="#A1A1AA" />
      <g transform="translate(3.6 -11.6)" style={whistle}>
        <path
          d="M0 -1 L1.6 -1.8 M0 0 L2 0 M0 1 L1.6 1.8"
          stroke="#FAFAF9"
          strokeWidth={0.35}
          strokeLinecap="round"
          style={{ ...blow, transformBox: "fill-box", transformOrigin: "0 50%" }}
        />
      </g>
    </g>
  );
}

function Defs() {
  return (
    <defs>
      <linearGradient id="mb-stone" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#FFFFFF" />
        <stop offset=".55" stopColor="#E7E5E4" />
        <stop offset="1" stopColor="#B8B2AC" />
      </linearGradient>
      <radialGradient id="mb-iron" cx=".36" cy=".3" r=".75">
        <stop offset="0" stopColor="#A1A1AA" />
        <stop offset=".25" stopColor="#52525B" />
        <stop offset=".7" stopColor="#27272A" />
        <stop offset="1" stopColor="#09090B" />
      </radialGradient>
    </defs>
  );
}
