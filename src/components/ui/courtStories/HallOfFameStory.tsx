import StoryStage from "./StoryStage";
import { type Acts, ON, OFF, animations, rand, stays, timing, type Cycle, stillAt } from "./storyKit";

/** A camera flash (held stops so flashes start all through the turn). */
const FLASH: Cycle = [
  [0, "opacity:0;transform:scale(.3)"],
  [0.21, "opacity:0;transform:scale(.3)"],
  [0.42, "opacity:0;transform:scale(.3)"],
  [0.63, "opacity:0;transform:scale(.3)"],
  [0.84, "opacity:0;transform:scale(.3)"],
  [0.9, "opacity:1;transform:scale(1)"],
  [1, "opacity:0;transform:scale(.3)"],
];
/** The banner rippling. */
const RIPPLE: Cycle = [
  [0, "transform:skewY(0)"],
  [0.5, "transform:skewY(2deg)"],
  [1, "transform:skewY(0)"],
];

/**
 * The Hall of Fame's story, an act at a time (tiers III to V), every act ending with a great green velvet drape
 * sweeping across close to the camera:
 * 1. Just the drape.
 * 2. A pedestal rises at center court with something under a velvet cloth, roped off, cameras flashing. Then the
 *    drape.
 * 3. The cloth is whipped off to show a gold bust, and it flies away across the court. It was that cloth all along.
 */

const SPOT: [number, number] = [50, 66];
const CROSS = 1.6;

export default function HallOfFameStory({ acts }: { acts: Acts }) {
  const t = timing(acts, { 1: 1.2, 2: 3.8, 3: 5.6 }, CROSS, CROSS / 2);
  const { track, loop, css } = animations(`hf${acts}`, t);
  const unveil = acts === 3;

  const pedestal = track(
    "pedestal",
    [
      [0.3, `${OFF};transform:translate(0,8px) scaleY(.2)`],
      [1.1, `${ON};transform:translate(0,0) scaleY(1)`],
      [t.reset.from, `${ON};transform:translate(0,0) scaleY(1)`],
      [t.reset.to, `${OFF};transform:translate(0,0) scaleY(1)`],
    ],
    "ease-out",
  );
  const ropes = track("ropes", stays(0.9, t, 0.4));
  const flashes = track("flashes", stays(1.2, t, 0.2));
  // The cloth rises with the pedestal (it shows when the pedestal does); in act 3 it's whipped off and flies away.
  const cloth = track(
    "cloth",
    unveil
      ? [
          [2.6, `${ON};transform:translate(0,0) rotate(0) scale(1)`],
          [2.95, `${ON};transform:translate(-4px,-14px) rotate(-25deg) scale(1.05)`],
          [3.8, `${ON};transform:translate(-70px,-36px) rotate(-200deg) scale(.8)`],
          [3.81, `${OFF};transform:translate(-70px,-36px) rotate(-200deg) scale(.8)`],
        ]
      : [[0, `${ON};transform:translate(0,0)`]],
  );
  const gleam = track("gleam", [
    [3, "transform:translate(-14px,0)"],
    [3.8, "transform:translate(14px,0)"],
  ]);

  const drape = track("drape", [
    [t.pass, "transform:translate(-160px,0)"],
    [t.pass + CROSS, "transform:translate(265px,0)"],
  ]);

  return (
    <StoryStage css={css} still={stillAt("hall-of-fame", acts, t)}>
      <Defs />
      {acts >= 2 && (
        <>
          <g style={ropes}>
            {[-1, 1].map((side) => (
              <g key={side}>
                <path
                  d={`M${SPOT[0] + side * 9} ${SPOT[1] - 5} Q${SPOT[0] + side * 14} ${SPOT[1] - 1} ${SPOT[0] + side * 19} ${SPOT[1] - 5}`}
                  stroke="#991B1B"
                  strokeWidth={1}
                  fill="none"
                />
                {[9, 19].map((dx) => (
                  <g key={dx} transform={`translate(${SPOT[0] + side * dx} ${SPOT[1] + 1})`}>
                    <ellipse cy={0.3} rx={1.6} ry={0.5} fill="#000" opacity={0.25} />
                    <rect x={-0.5} y={-7} width={1} height={7} fill="url(#hf-gold)" />
                    <circle cy={-7.2} r={0.9} fill="#FDE68A" />
                  </g>
                ))}
              </g>
            ))}
          </g>
          <g transform={`translate(${SPOT[0]} ${SPOT[1]})`}>
            <g style={pedestal}>
              <Pedestal />
              {unveil && (
                <g transform="translate(0 -11)">
                  <Bust />
                  <g clipPath="url(#hf-bustclip)">
                    <rect
                      x={-3}
                      y={-16}
                      width={4}
                      height={18}
                      fill="#FFFBEB"
                      opacity={0.6}
                      transform="skewX(-20)"
                      style={gleam}
                    />
                  </g>
                </g>
              )}
              <g transform="translate(0 -11)">
                <g style={cloth}>
                  <Cloth />
                </g>
              </g>
            </g>
          </g>
          <g style={flashes}>
            {Array.from({ length: 12 }, (_, i) => (
              <g key={i} transform={`translate(${i % 2 ? 96 : 4} ${10 + i * 7.5})`}>
                <path
                  d="M0 -3 L0.6 -0.6 L3 0 L0.6 0.6 L0 3 L-0.6 0.6 L-3 0 L-0.6 -0.6Z"
                  fill="#FFFFFF"
                  style={{
                    ...loop("flash", FLASH, 0.8 + rand(i, 1) * 0.9, "linear", rand(i, 2)),
                    transformBox: "fill-box",
                    transformOrigin: "center",
                  }}
                />
              </g>
            ))}
          </g>
        </>
      )}

      {/* The drape, swept across close to the camera. */}
      <g style={drape}>
        <g style={loop("ripple", RIPPLE, 0.7, "ease-in-out")}>
          <rect x={-130} y={-20} width={260} height={124} fill="url(#hf-velvet)" />
          <rect x={-130} y={-20} width={260} height={124} fill="url(#hf-folds)" />
          <rect x={-130} y={100} width={260} height={3} fill="url(#hf-gold)" />
          {Array.from({ length: 52 }, (_, i) => (
            <rect key={i} x={-129 + i * 5} y={103} width={1.4} height={5 + (i % 3)} fill="#D4A017" />
          ))}
        </g>
      </g>
    </StoryStage>
  );
}

/** A marble column-pedestal, its foot at (0, 0), its top at -11. */
function Pedestal() {
  return (
    <g>
      <ellipse cy={0.4} rx={7} ry={1.3} fill="#000" opacity={0.25} />
      <rect x={-6} y={-2} width={12} height={2} fill="#E7E5E4" />
      <rect x={-4.6} y={-9.6} width={9.2} height={7.6} fill="url(#hf-marble)" />
      <rect x={-5.8} y={-11} width={11.6} height={1.6} fill="#F5F5F4" />
      <rect x={-3.6} y={-7.6} width={7.2} height={3} rx={0.4} fill="url(#hf-gold)" />
    </g>
  );
}

/** A gold bust of a player: shoulders in a jersey, a head; its foot at (0, 0). */
function Bust() {
  return (
    <g>
      <path d="M-6 0 Q-6.4 -4.6 -2.4 -5.6 H2.4 Q6.4 -4.6 6 0Z" fill="url(#hf-gold)" />
      <path d="M-2 -5.6 L0 -3.4 L2 -5.6" stroke="#8A6510" strokeWidth={0.4} fill="none" />
      <rect x={-1.1} y={-7.4} width={2.2} height={2.2} fill="url(#hf-gold)" />
      <ellipse cy={-10.2} rx={3} ry={3.5} fill="url(#hf-gold)" />
      <path d="M-3 -11.4 Q0 -14.8 3 -11.4 Q2 -13 0 -13 Q-2 -13 -3 -11.4Z" fill="#8A6510" opacity={0.6} />
    </g>
  );
}

/** The velvet cloth over the bust, gathered at the top, its foot at (0, 0). */
function Cloth() {
  return (
    <g>
      <path
        d="M-7 0.4 Q-6.6 -8 -3.6 -12.6 Q0 -15.6 3.6 -12.6 Q6.6 -8 7 0.4 Q3.5 -0.6 0 0.6 Q-3.5 -0.6 -7 0.4Z"
        fill="url(#hf-velvet)"
      />
      <path
        d="M-2.6 -11 Q-3.6 -5 -4.4 0 M1.8 -12 Q2.4 -6 3.4 0"
        stroke="#052E16"
        strokeWidth={0.5}
        fill="none"
        opacity={0.6}
      />
      <path d="M-7 0.4 Q-3.5 -0.6 0 0.6 Q3.5 -0.6 7 0.4" stroke="#D4A017" strokeWidth={0.6} fill="none" />
      <circle cy={-14.6} r={0.9} fill="#D4A017" />
    </g>
  );
}

function Defs() {
  return (
    <defs>
      <linearGradient id="hf-gold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#FDE68A" />
        <stop offset=".5" stopColor="#D4A017" />
        <stop offset="1" stopColor="#8A6510" />
      </linearGradient>
      <linearGradient id="hf-marble" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#D6D3D1" />
        <stop offset=".4" stopColor="#FAFAF9" />
        <stop offset="1" stopColor="#A8A29E" />
      </linearGradient>
      <linearGradient id="hf-velvet" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#14532D" />
        <stop offset="1" stopColor="#052E16" />
      </linearGradient>
      <pattern id="hf-folds" width="18" height="10" patternUnits="userSpaceOnUse">
        <rect width="18" height="10" fill="url(#hf-fold)" />
      </pattern>
      <linearGradient id="hf-fold" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#000" stopOpacity=".35" />
        <stop offset=".4" stopColor="#4ADE80" stopOpacity=".18" />
        <stop offset=".7" stopColor="#000" stopOpacity=".1" />
        <stop offset="1" stopColor="#000" stopOpacity=".35" />
      </linearGradient>
      <clipPath id="hf-bustclip">
        <path d="M-6 0 Q-6.4 -4.6 -2.4 -5.6 H-1.1 V-7.4 H1.1 V-5.6 H2.4 Q6.4 -4.6 6 0Z M0 -13.7 a3 3.5 0 1 0 0.01 0Z" />
      </clipPath>
    </defs>
  );
}
