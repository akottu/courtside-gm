import StoryStage from "./StoryStage";
import { type Acts, ON, OFF, animations, stays, timing } from "./storyKit";

/**
 * Ring Season's story, an act at a time (tiers III to V), every act ending with a championship ring rolling across
 * so close to the camera that its jeweled face fills the court:
 * 1. Just the ring.
 * 2. A velvet ring box sits at center court; its lid opens and light pours out, the ring glinting inside. Then the
 *    ring rolls by.
 * 3. The ring hops out of the box, spins on the floor like a coin, wobbles down, rights itself, and rolls off. It
 *    was that ring all along.
 */

/** The box, at center court (the foot of its front). */
const BOX: [number, number] = [50, 60];
const R = 84;
const CROSS = 1.5;

export default function RingSeasonStory({ acts }: { acts: Acts }) {
  const t = timing(acts, { 1: 1.2, 2: 3.6, 3: 6.8 }, CROSS, CROSS / 2);
  const { track, css } = animations(`rs${acts}`, t);
  const hops = acts === 3;

  const box = track(
    "box",
    [
      [0.3, `${OFF};transform:translate(0,-8px)`],
      [0.7, `${ON};transform:translate(0,0)`],
      [t.reset.from, `${ON};transform:translate(0,0)`],
      [t.reset.to, `${OFF};transform:translate(0,0)`],
    ],
    "ease-out",
  );
  const lid = track(
    "lid",
    [
      [1.1, "transform:scaleY(1)"],
      [1.5, "transform:scaleY(-.55)"],
    ],
    "ease-in-out",
  );
  const rays = track("rays", stays(1.45, t, 0.4));
  // The ring: in the box, then (act 3) hops out, spins like a coin, settles, and rolls off to the left.
  const at = (x: number, y: number, turn = 0) => `transform:translate(${x}px,${y}px) rotate(${turn}deg)`;
  const inBox: [number, number] = [BOX[0], BOX[1] - 9];
  const floor: [number, number] = [BOX[0] + 4, BOX[1] + 14];
  const ring = track(
    "ring",
    hops
      ? [
          [1.4, `${OFF};${at(...inBox)}`],
          [1.6, `${ON};${at(...inBox)}`],
          [2.4, `${ON};${at(...inBox)}`],
          [2.7, `${ON};${at(inBox[0] + 2, inBox[1] - 9)}`],
          [3, `${ON};${at(...floor)}`],
          [5, `${ON};${at(...floor)}`],
          [5.9, `${ON};${at(-12, floor[1], -540)}`],
          [5.91, `${OFF};${at(-12, floor[1], -540)}`],
        ]
      : stays(1.4, t, 0.2, at(...inBox)),
  );
  // Its spin on the floor: fast as a coin, slowing, wobbling flat, then back up on its edge.
  const spin = track("spin", [
    [3, "transform:scaleX(1)"],
    // Each half turn a little slower than the last.
    ...Array.from({ length: 14 }, (_, i): [number, string] => [
      3.05 + 1.45 * Math.pow((i + 1) / 14, 1.5),
      `transform:scaleX(${i % 2 ? 1 : 0.08})`,
    ]),
    [4.6, "transform:scaleX(1) scaleY(.35)"],
    [4.75, "transform:scaleX(1) scaleY(.5)"],
    [4.9, "transform:scaleX(1) scaleY(.35)"],
    [5, "transform:scaleX(1) scaleY(1)"],
  ]);

  const roll = track("roll", [
    [t.pass, `transform:translate(${-R - 10}px,52px) rotate(0deg)`],
    [t.pass + CROSS, `transform:translate(${100 + R + 10}px,48px) rotate(220deg)`],
  ]);

  return (
    <StoryStage
      css={() =>
        css() + "@keyframes rs-wink{0%,70%,100%{opacity:0;transform:scale(.4)}85%{opacity:1;transform:scale(1)}}"
      }
    >
      <Defs />
      {acts >= 2 && (
        <g transform={`translate(${BOX[0]} ${BOX[1]})`}>
          <g style={box}>
            <ellipse cy={0.5} rx={10} ry={1.6} fill="#000" opacity={0.25} />
            {/* Light pouring out of the open box. */}
            <g style={rays}>
              <path d="M-6 -9 L-22 -40 L22 -40 L6 -9Z" fill="url(#rs-rays)" />
            </g>
            {/* Back of the box and its lid, hinged at the top of the back. */}
            <g transform="translate(0 -9)">
              <g style={lid}>
                <path d="M-8 0 V-7 Q-8 -8.4 -6.6 -8.4 H6.6 Q8 -8.4 8 -7 V0Z" fill="url(#rs-velvet)" />
                <rect x={-8} y={-1.2} width={16} height={1.2} fill="#D4A017" />
              </g>
            </g>
            {/* The cushion and the box's front. */}
            <path d="M-7 -9 Q0 -6.6 7 -9 V-5 H-7Z" fill="#F5F3FF" />
            <path d="M-8.4 0 V-5.4 H8.4 V0 Q8.4 1 7.4 1 H-7.4 Q-8.4 1 -8.4 0Z" fill="url(#rs-velvet)" />
            <rect x={-8.4} y={-5.6} width={16.8} height={0.8} fill="#D4A017" />
          </g>
        </g>
      )}
      {acts >= 2 && (
        <g style={ring}>
          <g style={hops ? spin : undefined}>
            <RingFace r={5} />
          </g>
        </g>
      )}

      {/* The ring rolling by, close to the camera. */}
      <g style={roll}>
        <RingFace r={R} />
      </g>
    </StoryStage>
  );
}

/** A championship ring's face, r across around (0, 0): a gold bezel, a ring of diamonds, a purple stone. */
function RingFace({ r }: { r: number }) {
  const n = 18;
  return (
    <g>
      <circle r={r} fill="url(#rs-gold)" />
      <circle r={r * 0.94} fill="none" stroke="#7C5A0B" strokeWidth={r * 0.02} />
      {Array.from({ length: 24 }, (_, i) => (
        <rect
          key={`g${i}`}
          x={-r * 0.015}
          y={-r * 0.99}
          width={r * 0.03}
          height={r * 0.12}
          fill="#8A6510"
          transform={`rotate(${i * 15})`}
        />
      ))}
      <circle r={r * 0.78} fill="#E5E7EB" />
      {Array.from({ length: n }, (_, i) => (
        <g key={i} transform={`rotate(${(i * 360) / n}) translate(0 ${-r * 0.66})`}>
          <circle r={r * 0.1} fill="url(#rs-diamond)" stroke="#94A3B8" strokeWidth={r * 0.008} />
          <path
            d={`M${-r * 0.05} 0 L0 ${-r * 0.06} L${r * 0.05} 0 L0 ${r * 0.06}Z`}
            fill="#fff"
            style={{ animation: `rs-wink ${1.1 + (i % 5) * 0.23}s linear ${-(i % 7) * 0.31}s infinite` }}
          />
        </g>
      ))}
      <circle r={r * 0.5} fill="url(#rs-stone)" stroke="#D4A017" strokeWidth={r * 0.05} />
      <path
        d={`M0 ${-r * 0.3} L${r * 0.26} 0 L0 ${r * 0.3} L${-r * 0.26} 0Z`}
        fill="none"
        stroke="#C4B5FD"
        strokeWidth={r * 0.02}
        opacity={0.7}
      />
      <ellipse
        cx={-r * 0.18}
        cy={-r * 0.2}
        rx={r * 0.12}
        ry={r * 0.07}
        fill="#fff"
        opacity={0.45}
        transform="rotate(-30)"
      />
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
      <radialGradient id="rs-diamond" cx=".4" cy=".35" r=".7">
        <stop offset="0" stopColor="#FFFFFF" />
        <stop offset=".6" stopColor="#E0F2FE" />
        <stop offset="1" stopColor="#94A3B8" />
      </radialGradient>
      <linearGradient id="rs-velvet" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#6D28D9" />
        <stop offset="1" stopColor="#2E1065" />
      </linearGradient>
      <linearGradient id="rs-rays" x1="0" y1="1" x2="0" y2="0">
        <stop offset="0" stopColor="#FEF3C7" stopOpacity=".85" />
        <stop offset="1" stopColor="#FDE68A" stopOpacity="0" />
      </linearGradient>
    </defs>
  );
}
