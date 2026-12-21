import type { CSSProperties } from "react";
import StoryStage from "./StoryStage";
import { type Acts, ON, OFF, animations, stays, timing, type Cycle, drawnPieces, stillAt } from "./storyKit";
import Drawn from "./Drawn";
import type { Stops } from "./storyKeyframes";

/** A star twinkling. */
const TWINKLE: Cycle = [
  [0, "transform:scale(1);opacity:1"],
  [0.5, "transform:scale(.6);opacity:.65"],
  [1, "transform:scale(1);opacity:1"],
];

/**
 * Midnight's story, an act at a time (tiers III to V), every act ending with a comet streaking across close to the
 * camera, its tail filling the court:
 * 1. Just the comet.
 * 2. Stars light up across the night floor one by one and join into a constellation: a player rising to dunk. Then
 *    the comet.
 * 3. The constellation comes alive: the player leaps and throws it down, and the ball, a star, bounces up off the
 *    floor and streaks away. It was that star all along.
 */

/** The constellation's stars, around (0, 0) (the player's hips), facing right; the ball is apart (BALL). */
const STARS: [number, number][] = [
  [3, -24], // head
  [0, -17], // shoulders
  [7, -26], // elbow
  [10, -33], // hand
  [-6, -13], // back elbow
  [-10, -7], // back hand
  [-2, -3], // hips
  [6, 4], // knee
  [4, 14], // foot
  [-8, 6], // back knee
  [-14, 2], // back foot
];
const LINKS: [number, number][] = [
  [0, 1],
  [1, 2],
  [2, 3],
  [1, 4],
  [4, 5],
  [1, 6],
  [6, 7],
  [7, 8],
  [6, 9],
  [9, 10],
];
const BALL: [number, number] = [13, -37];
/** Where the constellation stands, and the rim it dunks on. */
const AT: [number, number] = [34, 66];
const RIM: [number, number] = [50, 11];

export default function MidnightStory({ acts }: { acts: Acts }) {
  const t = timing(acts, { 1: 1.2, 2: 4.4, 3: 7.2 }, 1.3, 0.9);
  const { track, loop, css } = animations(`mn${acts}`, t);
  const alive = acts === 3;
  // In act 3 the constellation fades once the ball has gone; in act 2 it stays until the comet.
  const fade = (at: number): Stops =>
    alive
      ? [
          [at, OFF],
          [at + 0.25, ON],
          [6.1, ON],
          [6.7, OFF],
        ]
      : stays(at, t, 0.25);
  const star = (i: number) => track(`star${i}`, fade(0.3 + i * 0.15));
  const link = (k: number) => {
    const at = 2.1 + k * 0.1;
    return drawnPieces([
      [at, "stroke-dashoffset:1"],
      [at + 0.35, "stroke-dashoffset:0"],
    ]).map((stops, j) => track(`link${k}-${j}`, stops));
  };
  const lines = track("lines", alive ? fade(2) : stays(2, t, 0.01));
  const ballAt = (x: number, y: number) => `transform:translate(${x}px,${y}px)`;
  const handBall: [number, number] = [AT[0] + BALL[0], AT[1] + BALL[1]];
  const ball = track(
    "ball",
    alive
      ? [
          [2, `${OFF};${ballAt(...handBall)}`],
          [2.3, `${ON};${ballAt(...handBall)}`],
          [3.6, `${ON};${ballAt(...handBall)}`],
          [4.2, `${ON};${ballAt(RIM[0] - 1, RIM[1] - 3)}`],
          [4.5, `${ON};${ballAt(RIM[0], RIM[1])}`],
          [4.85, `${ON};${ballAt(RIM[0], RIM[1] + 22)}`],
          [5, `${ON};${ballAt(RIM[0] + 1, RIM[1] + 30)}`],
          [5.3, `${ON};${ballAt(RIM[0] + 2, RIM[1] + 22)}`],
          // Off it streaks, up and away to the left.
          [5.9, `${ON};${ballAt(-24, -18)}`],
          [5.91, `${OFF};${ballAt(-24, -18)}`],
        ]
      : stays(2, t, 0.25, ballAt(...handBall)),
  );
  const streak = track("streak", [
    [5.25, OFF],
    [5.35, ON],
    [5.9, ON],
    [5.91, OFF],
  ]);
  const leap = track(
    "leap",
    alive
      ? [
          [3.6, `transform:translate(${AT[0]}px,${AT[1]}px)`],
          [4.2, `transform:translate(${AT[0] + 2}px,${AT[1] - 21}px)`],
          [4.5, `transform:translate(${AT[0] + 3}px,${AT[1] - 18}px)`],
          [5.2, `transform:translate(${AT[0] + 3}px,${AT[1]}px)`],
        ]
      : [[0, `transform:translate(${AT[0]}px,${AT[1]}px)`]],
    "ease-in-out",
  );
  const slam = track("slam", [
    [4.45, `${OFF};transform:scale(.2)`],
    [4.5, `${ON};transform:scale(.4)`],
    [5, `${OFF};transform:scale(1.6)`],
  ]);
  const comet = track("comet", [
    [t.pass, "transform:translate(-80px,70px) rotate(-6deg)"],
    [t.pass + 1.3, "transform:translate(340px,26px) rotate(-6deg)"],
  ]);

  return (
    <StoryStage css={css} still={stillAt("midnight", acts, t)}>
      <Defs />
      {acts >= 2 && (
        <>
          <g style={leap}>
            <g style={lines} stroke="#DDD6FE" strokeWidth={0.45} opacity={0.75} filter="url(#mn-glow)">
              {LINKS.map(([a, b], k) => (
                <Drawn key={k} d={`M${STARS[a][0]} ${STARS[a][1]} L${STARS[b][0]} ${STARS[b][1]}`} pieces={link(k)} />
              ))}
            </g>
            {STARS.map(([x, y], i) => (
              <g key={i} transform={`translate(${x} ${y})`}>
                <g style={star(i)}>
                  <Star
                    r={i === 0 ? 2.2 : 1.7}
                    twinkle={loop("twinkle", TWINKLE, 0.9 + (i % 4) * 0.35, "ease-in-out")}
                  />
                </g>
              </g>
            ))}
          </g>
          {alive && (
            <g transform={`translate(${RIM[0]} ${RIM[1]})`}>
              <circle r={10} fill="none" stroke="#EDE9FE" strokeWidth={1} style={slam} filter="url(#mn-glow)" />
            </g>
          )}
          <g style={ball}>
            <g style={streak}>
              {/* Its tail as it streaks away, pointing back the way it came. */}
              <path d="M0 -1.6 L26 18 L0 1.6Z" fill="url(#mn-tail)" transform="rotate(-6)" />
            </g>
            <Star r={3} twinkle={loop("twinkle", TWINKLE, 0.6, "ease-in-out")} />
          </g>
        </>
      )}

      {/* The comet, close to the camera: a blazing head and a tail wide enough to fill the court. */}
      <g style={comet}>
        <path d="M0 -84 Q-160 -80 -440 -34 L-440 34 Q-160 80 0 84 Z" fill="url(#mn-trail)" filter="url(#mn-soft)" />
        <path d="M0 -40 Q-140 -30 -360 -8 L-360 8 Q-140 30 0 40 Z" fill="url(#mn-core)" filter="url(#mn-soft)" />
        {/* Streaks along the tail. */}
        {[-56, -38, -22, -8, 8, 22, 38, 56].map((y, i) => (
          <path
            key={i}
            d={`M${-30 - (i % 3) * 20} ${y * 0.9} L${-360 + (i % 2) * 60} ${y * 0.4}`}
            stroke="#F5F3FF"
            strokeWidth={1.2 + (i % 3) * 0.6}
            opacity={0.35}
            strokeLinecap="round"
          />
        ))}
        <circle r={52} fill="url(#mn-head)" />
      </g>
    </StoryStage>
  );
}

/** A star: a four-pointed glint over a soft glow, twinkling (`twinkle`: its little loop). */
function Star({ r, twinkle }: { r: number; twinkle: CSSProperties }) {
  return (
    <g style={twinkle}>
      <circle r={r * 1.6} fill="url(#mn-halo)" />
      <path
        d={`M0 ${-r * 1.6} Q0 0 ${r * 1.6} 0 Q0 0 0 ${r * 1.6} Q0 0 ${-r * 1.6} 0 Q0 0 0 ${-r * 1.6}Z`}
        fill="#F5F3FF"
      />
      <circle r={r * 0.45} fill="#FFFFFF" />
    </g>
  );
}

function Defs() {
  return (
    <defs>
      <radialGradient id="mn-halo">
        <stop offset="0" stopColor="#EDE9FE" stopOpacity=".9" />
        <stop offset=".4" stopColor="#C4B5FD" stopOpacity=".45" />
        <stop offset="1" stopColor="#8B5CF6" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="mn-head">
        <stop offset="0" stopColor="#FFFFFF" />
        <stop offset=".35" stopColor="#F5F3FF" />
        <stop offset=".6" stopColor="#DDD6FE" stopOpacity=".9" />
        <stop offset="1" stopColor="#8B5CF6" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="mn-trail" x1="1" y1="0" x2="0" y2="0">
        <stop offset="0" stopColor="#EDE9FE" />
        <stop offset=".3" stopColor="#A78BFA" stopOpacity=".97" />
        <stop offset=".7" stopColor="#3730A3" stopOpacity=".85" />
        <stop offset="1" stopColor="#1E1B4B" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="mn-core" x1="1" y1="0" x2="0" y2="0">
        <stop offset="0" stopColor="#FFFFFF" />
        <stop offset=".5" stopColor="#EDE9FE" stopOpacity=".8" />
        <stop offset="1" stopColor="#DDD6FE" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="mn-tail" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#F5F3FF" />
        <stop offset="1" stopColor="#8B5CF6" stopOpacity="0" />
      </linearGradient>
      <filter id="mn-glow" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="0.6" result="g" />
        <feMerge>
          <feMergeNode in="g" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
      <filter id="mn-soft" x="-10%" y="-30%" width="120%" height="160%">
        <feGaussianBlur stdDeviation="5" />
      </filter>
    </defs>
  );
}
