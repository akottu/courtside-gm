import type { CSSProperties } from "react";
import StoryStage from "./StoryStage";
import { type Acts, ON, OFF, animations, rand, stays, timing } from "./storyKit";

/**
 * The Finals' story, an act at a time (tiers III to V), every act ending with a championship banner dropping down
 * over the whole court, close to the camera, and being raised away to the rafters:
 * 1. Just the banner.
 * 2. A trophy rises at center court in a shower of gold confetti, cameras flashing all round. Then the banner.
 * 3. It starts with the clock: three, two, one, and the buzzer.
 */

const CROSS = 1.8;

export default function FinalsStory({ acts }: { acts: Acts }) {
  const t = timing(acts, { 1: 1.2, 2: 3.8, 3: 6.4 }, CROSS, 0.85);
  const { track, css } = animations(`fn${acts}`, t);
  const d = acts === 3 ? 2.6 : 0;

  const count = (k: number) =>
    track(`count${k}`, [
      [0.3 + k * 0.7, `${OFF};transform:scale(1.6)`],
      [0.35 + k * 0.7, `${ON};transform:scale(1)`],
      [0.85 + k * 0.7, `${ON};transform:scale(.95)`],
      [1 + k * 0.7, `${OFF};transform:scale(.8)`],
    ]);
  const buzzer = track("buzzer", [
    [2.4, `${OFF};transform:scale(.3)`],
    [2.45, `${ON};transform:scale(.4)`],
    [3.2, `${OFF};transform:scale(2.4)`],
  ]);
  const trophy = track(
    "trophy",
    [
      [d + 0.4, `${OFF};transform:translate(0,10px) scale(.3)`],
      [d + 1.3, `${ON};transform:translate(0,0) scale(1)`],
      [t.reset.from, `${ON};transform:translate(0,0) scale(1)`],
      [t.reset.to, `${OFF};transform:translate(0,0) scale(1)`],
    ],
    "ease-out",
  );
  const party = track("party", stays(d + 1, t, 0.3));

  const banner = track("banner", [
    [t.pass, "transform:translate(0,-175px)"],
    [t.pass + 0.55, "transform:translate(0,4px)"],
    [t.pass + 0.68, "transform:translate(0,-2px)"],
    [t.pass + 0.8, "transform:translate(0,0)"],
    [t.pass + 1.1, "transform:translate(0,0)"],
    [t.pass + CROSS, "transform:translate(0,-175px)"],
  ]);

  return (
    <StoryStage
      css={() =>
        css() +
        "@keyframes fn-fall{0%{transform:translate(0,-20px) rotate(0)}100%{transform:translate(var(--dx),125px) rotate(var(--r))}}@keyframes fn-flash{0%,86%,100%{opacity:0;transform:scale(.3)}90%{opacity:1;transform:scale(1)}}"
      }
    >
      <Defs />
      {acts === 3 && (
        <g transform="translate(50 54)">
          {["3", "2", "1"].map((n, k) => (
            <g key={n} style={count(k)}>
              <text
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={30}
                fontWeight={900}
                fill="#D4A017"
                stroke="#0B1B3F"
                strokeWidth={0.8}
                fontFamily="system-ui, sans-serif"
              >
                {n}
              </text>
            </g>
          ))}
          <circle r={18} fill="none" stroke="#EF4444" strokeWidth={2} style={buzzer} />
        </g>
      )}
      {acts >= 2 && (
        <>
          <g transform="translate(50 62)">
            <g style={trophy}>
              <Trophy />
            </g>
          </g>
          <g style={party}>
            {Array.from({ length: 80 }, (_, i) => (
              <rect
                key={i}
                x={rand(i, 1) * 100}
                y={0}
                width={1.4}
                height={2.8}
                fill={i % 3 ? "#D4A017" : i % 2 ? "#FDE68A" : "#0B1B3F"}
                style={
                  {
                    "--dx": `${(rand(i, 2) - 0.5) * 20}px`,
                    "--r": `${360 + rand(i, 3) * 540}deg`,
                    animation: `fn-fall ${1.8 + rand(i, 4) * 1.4}s linear ${-rand(i, 5) * 3}s infinite`,
                  } as CSSProperties
                }
              />
            ))}
            {/* Cameras flashing from the crowd at both sides. */}
            {Array.from({ length: 10 }, (_, i) => (
              <g key={i} transform={`translate(${i % 2 ? 97 : 3} ${12 + i * 8.5})`}>
                <path
                  d="M0 -3 L0.6 -0.6 L3 0 L0.6 0.6 L0 3 L-0.6 0.6 L-3 0 L-0.6 -0.6Z"
                  fill="#FFFFFF"
                  style={{
                    animation: `fn-flash ${0.9 + rand(i, 6) * 0.9}s linear ${-rand(i, 7)}s infinite`,
                    transformBox: "fill-box",
                    transformOrigin: "center",
                  }}
                />
              </g>
            ))}
          </g>
        </>
      )}

      {/* The championship banner, dropped over the court and raised away. */}
      <g style={banner}>
        <path d="M-6 -60 H106 V112 L50 128 L-6 112Z" fill="url(#fn-banner)" />
        <path d="M-2 -56 H102 V109 L50 124 L-2 109Z" fill="none" stroke="#D4A017" strokeWidth={2.4} />
        <path d="M2 -52 H98 V106 L50 120 L2 106Z" fill="none" stroke="#D4A017" strokeWidth={0.6} />
        <rect x={-8} y={-64} width={116} height={6} rx={2} fill="#8A6510" />
        <g transform="translate(50 46) scale(1.9)">
          <Trophy />
        </g>
        <text
          x={50}
          y={66}
          textAnchor="middle"
          fontSize={11.5}
          fontWeight={900}
          letterSpacing={1.2}
          fill="#D4A017"
          fontFamily="system-ui, sans-serif"
        >
          CHAMPIONS
        </text>
        {[30, 40, 50, 60, 70].map((x, i) => (
          <path
            key={i}
            transform={`translate(${x} ${80 + (i === 2 ? 1 : 0)}) scale(${i === 2 ? 1.4 : 1})`}
            d="M0 -3 L0.9 -0.9 L3.1 -0.9 L1.3 0.5 L1.9 2.7 L0 1.4 L-1.9 2.7 L-1.3 0.5 L-3.1 -0.9 L-0.9 -0.9Z"
            fill="#D4A017"
          />
        ))}
      </g>
    </StoryStage>
  );
}

/** A gold trophy cup with two handles on a base, its foot at (0, 0), about 20 tall. */
function Trophy() {
  return (
    <g>
      <ellipse cy={0.4} rx={7} ry={1.3} fill="#000" opacity={0.2} />
      <path d="M-5.5 0 V-2.6 H5.5 V0Z" fill="#0B1B3F" />
      <path d="M-4.4 -2.6 V-4.4 H4.4 V-2.6Z" fill="url(#fn-gold)" />
      <path d="M-1 -4.4 L-1.4 -8.4 H1.4 L1 -4.4Z" fill="url(#fn-gold)" />
      <path d="M-6 -19 H6 Q6 -10 0 -8.4 Q-6 -10 -6 -19Z" fill="url(#fn-gold)" />
      <path d="M-6 -17.4 Q-9.4 -17.4 -9 -14 Q-8.6 -11.6 -4.6 -11" stroke="url(#fn-gold)" strokeWidth={1} fill="none" />
      <path d="M6 -17.4 Q9.4 -17.4 9 -14 Q8.6 -11.6 4.6 -11" stroke="url(#fn-gold)" strokeWidth={1} fill="none" />
      <ellipse cy={-19} rx={6} ry={1.1} fill="#FDE68A" />
      <path d="M-3.4 -17.6 Q-3.8 -12.6 -1.6 -10.6" stroke="#FFF7D6" strokeWidth={0.6} fill="none" opacity={0.7} />
    </g>
  );
}

function Defs() {
  return (
    <defs>
      <linearGradient id="fn-gold" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#8A6510" />
        <stop offset=".35" stopColor="#FDE68A" />
        <stop offset=".6" stopColor="#D4A017" />
        <stop offset="1" stopColor="#8A6510" />
      </linearGradient>
      <linearGradient id="fn-banner" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#13285A" />
        <stop offset="1" stopColor="#0B1B3F" />
      </linearGradient>
    </defs>
  );
}
