import type { CSSProperties } from "react";
import StoryStage from "./StoryStage";
import { type Acts, ON, OFF, animations, rand, stays, timing } from "./storyKit";

/**
 * Midnight's story, an act at a time (tiers III to V), every act ending with a swarm of bats pouring across close to
 * the camera and blacking out the court:
 * 1. Just the swarm.
 * 2. A clock glows on the floor, its hands sweep round to twelve and it strikes, the chimes rippling out. Then the
 *    swarm.
 * 3. A full moon rises first, and three bats are hanging from the rim; at the last stroke of midnight they drop,
 *    flap off into the dark, and come back with everyone they know.
 */

/** The clock, on the middle of the floor. */
const CLOCK: [number, number] = [50, 54];
/** The swarm: [x, y, scale, flap seconds], around (0, 0); the biggest are the closest to the camera. */
const SWARM = Array.from({ length: 54 }, (_, i): [number, number, number, number] => {
  const near = i < 14;
  return [
    (rand(i, 1) - 0.5) * (near ? 110 : 150),
    (rand(i, 2) - 0.5) * 120,
    near ? 3.2 + rand(i, 3) * 2.2 : 0.8 + rand(i, 3) * 1.8,
    0.16 + rand(i, 4) * 0.12,
  ];
}).sort((a, b) => a[2] - b[2]);
const ROOST: [number, number][] = [
  [46.5, 12.5],
  [50, 12.8],
  [53.5, 12.5],
];

export default function MidnightStory({ acts }: { acts: Acts }) {
  const t = timing(acts, { 1: 1.2, 2: 5, 3: 7.6 }, 1.5, 0.75);
  const { track, css } = animations(`mn${acts}`, t);
  const d = acts === 3 ? 1.2 : 0;
  const strike = d + 2.6;

  const clock = track("clock", stays(d + 0.3, t, 0.5));
  const minute = track("minute", [
    [d + 0.6, "transform:rotate(-120deg)"],
    [strike, "transform:rotate(0deg)"],
  ]);
  const hour = track("hour", [
    [d + 0.6, "transform:rotate(-10deg)"],
    [strike, "transform:rotate(0deg)"],
  ]);
  const chime = (k: number) =>
    track(`chime${k}`, [
      [strike + k * 0.45, `${OFF};transform:scale(.6)`],
      [strike + k * 0.45 + 0.02, `${ON};transform:scale(.6)`],
      [strike + k * 0.45 + 1, `${OFF};transform:scale(2.6)`],
    ]);
  const moon = track(
    "moon",
    [
      [0.2, `${OFF};transform:translate(0,14px)`],
      [1.4, `${ON};transform:translate(0,0)`],
      [t.reset.from, `${ON};transform:translate(0,0)`],
      [t.reset.to, `${OFF};transform:translate(0,0)`],
    ],
    "ease-out",
  );
  // The roosting bats: hang from the rim, drop at the last chime, and flap off to the left.
  const drop = strike + 1;
  const bat = (k: number) => {
    const [x, y] = ROOST[k];
    const go = drop + k * 0.15;
    return track(`bat${k}`, [
      [0.3, `${OFF};transform:translate(${x}px,${y}px) scale(.7,-.7)`],
      [0.6, `${ON};transform:translate(${x}px,${y}px) scale(.7,-.7)`],
      [go, `${ON};transform:translate(${x}px,${y}px) scale(.7,-.7)`],
      [go + 0.25, `${ON};transform:translate(${x - 2}px,${y + 8}px) scale(-.75,.75)`],
      [go + 1.4, `${ON};transform:translate(-14px,${18 + k * 8}px) scale(-.8,.8)`],
      [go + 1.41, `${OFF};transform:translate(-14px,${18 + k * 8}px) scale(-.8,.8)`],
    ]);
  };
  const folded = (k: number) => {
    const go = drop + k * 0.15;
    return track(`fold${k}`, [
      [go, "transform:scaleX(.35)"],
      [go + 0.1, "transform:scaleX(1)"],
    ]);
  };

  const swarm = track("swarm", [
    [t.pass, "transform:translate(-110px,50px)"],
    [t.pass + 1.5, "transform:translate(215px,44px)"],
  ]);

  return (
    <StoryStage
      css={() =>
        css() +
        "@keyframes mn-flap{0%,100%{transform:scaleY(1)}50%{transform:scaleY(-.35)}}@keyframes mn-glow{0%,100%{opacity:.75}50%{opacity:1}}"
      }
    >
      <Defs />
      {acts === 3 && (
        <>
          <g transform="translate(80 20)">
            <g style={moon}>
              <circle r={13} fill="url(#mn-moonglow)" />
              <circle r={7} fill="url(#mn-moon)" />
              <circle cx={-2} cy={-1.5} r={1.4} fill="#CBD5E1" opacity={0.6} />
              <circle cx={2.4} cy={2} r={1} fill="#CBD5E1" opacity={0.5} />
              <circle cx={1.2} cy={-3.4} r={0.7} fill="#CBD5E1" opacity={0.5} />
            </g>
          </g>
          {ROOST.map((_, k) => (
            <g key={k} style={bat(k)}>
              <Bat flap={0.18} wings={folded(k)} />
            </g>
          ))}
        </>
      )}
      {acts >= 2 && (
        <g transform={`translate(${CLOCK[0]} ${CLOCK[1]})`}>
          {[0, 1, 2].map((k) => (
            <circle key={k} r={17} fill="none" stroke="#C4B5FD" strokeWidth={0.8} style={chime(k)} />
          ))}
          <g style={clock}>
            <circle r={17} fill="url(#mn-face)" stroke="#C4B5FD" strokeWidth={0.7} filter="url(#mn-glow)" />
            {Array.from({ length: 12 }, (_, i) => (
              <rect
                key={i}
                x={-0.35}
                y={-15.5}
                width={0.7}
                height={i % 3 ? 1.6 : 3}
                fill="#E0E7FF"
                transform={`rotate(${i * 30})`}
              />
            ))}
            <g style={hour}>
              <rect x={-0.7} y={-9} width={1.4} height={10} rx={0.6} fill="#E0E7FF" />
            </g>
            <g style={minute}>
              <rect x={-0.45} y={-13.5} width={0.9} height={14.5} rx={0.4} fill="#F5F3FF" />
            </g>
            <circle r={1.1} fill="#F5F3FF" />
          </g>
        </g>
      )}

      {/* The swarm, close to the camera: a cloud of dark wings, the nearest ones huge. */}
      <g style={swarm}>
        <ellipse rx={92} ry={78} fill="url(#mn-dark)" />
        {SWARM.map(([x, y, s, f], i) => (
          <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
            <Bat flap={f} />
          </g>
        ))}
      </g>
    </StoryStage>
  );
}

/** A bat in flight, about 20 across around (0, 0), its wings beating every `flap` seconds. */
function Bat({ flap, wings }: { flap: number; wings?: CSSProperties }) {
  const beat: CSSProperties = { animation: `mn-flap ${flap}s ease-in-out infinite` };
  return (
    <g>
      <g style={wings}>
        <g style={beat}>
          <path
            d="M0 -0.6 Q-3 -4.6 -10 -3.4 Q-8.6 -1.6 -8.8 0.6 Q-7 -0.4 -5.6 1.2 Q-4.4 0 -3 1.4 Q-1.6 0.2 0 1Z"
            fill="#0F0A1F"
          />
          <path
            d="M0 -0.6 Q3 -4.6 10 -3.4 Q8.6 -1.6 8.8 0.6 Q7 -0.4 5.6 1.2 Q4.4 0 3 1.4 Q1.6 0.2 0 1Z"
            fill="#0F0A1F"
          />
        </g>
      </g>
      <ellipse rx={1.3} ry={2} fill="#1E1533" />
      <path
        d="M-0.9 -1.6 L-0.7 -3 L-0.2 -1.9 M0.9 -1.6 L0.7 -3 L0.2 -1.9"
        fill="#1E1533"
        stroke="#1E1533"
        strokeWidth={0.3}
      />
      <circle cx={-0.45} cy={-1.2} r={0.22} fill="#FDE047" />
      <circle cx={0.45} cy={-1.2} r={0.22} fill="#FDE047" />
    </g>
  );
}

function Defs() {
  return (
    <defs>
      <radialGradient id="mn-face">
        <stop offset="0" stopColor="#4C1D95" stopOpacity=".55" />
        <stop offset="1" stopColor="#1E1B4B" stopOpacity=".75" />
      </radialGradient>
      <radialGradient id="mn-moon" cx=".4" cy=".35" r=".7">
        <stop offset="0" stopColor="#FFFFFF" />
        <stop offset="1" stopColor="#E2E8F0" />
      </radialGradient>
      <radialGradient id="mn-moonglow">
        <stop offset=".45" stopColor="#E0E7FF" stopOpacity=".5" />
        <stop offset="1" stopColor="#A5B4FC" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="mn-dark">
        <stop offset="0" stopColor="#05030C" stopOpacity=".96" />
        <stop offset=".75" stopColor="#0B0618" stopOpacity=".9" />
        <stop offset="1" stopColor="#0B0618" stopOpacity="0" />
      </radialGradient>
      <filter id="mn-glow" x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="1" result="g" />
        <feMerge>
          <feMergeNode in="g" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </defs>
  );
}
