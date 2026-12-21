import type { CSSProperties } from "react";
import { keyframes, type Stops } from "./storyKeyframes";
import { littleLoops, drawnPieces, PIECES, fireFrames, FIRE_FRAMES, STILL_BEFORE, type Cycle } from "./storyKit";
import Flicker from "./Flicker";
import Drawn from "./Drawn";
import FireBird, { WINGBEAT, WINGBEAT_LATE } from "./FireBird";

/** Coals glowing and dimming. */
const COAL: Cycle = [
  [0, "opacity:1"],
  [0.4, "opacity:.6"],
  [0.7, "opacity:.85"],
  [1, "opacity:1"],
];

/**
 * Heat Check's story, told an act at a time (tiers III to V); every act ends the same way, with a bird of fire
 * sweeping across close to the camera, and the court is itself again once it has passed:
 * 1. Just the bird.
 * 2. Fire catches on the floor and burns the whole court up, leaving it charred and smoking with embers glowing in
 *    piles. Then the bird sweeps across.
 * 3. One pile of embers holds an egg. It rocks, cracks and hatches, and a tiny bird flies off to the left. Then the
 *    bird sweeps across: it was that bird all along.
 * The art is a 100x100 square laid over the court (cropped, never stretched).
 */

type Acts = 1 | 2 | 3;

/** Where the fire catches, in the order it spreads (out from the middle), and how big each blaze gets. */
const BLAZES: [number, number, number][] = [
  [50, 66, 1.25],
  [36, 72, 1],
  [64, 72, 1],
  [44, 52, 1.05],
  [58, 50, 0.95],
  [24, 60, 1],
  [76, 60, 1],
  [30, 42, 0.9],
  [70, 40, 0.9],
  [14, 78, 0.95],
  [86, 78, 0.95],
  [50, 34, 0.85],
  [16, 30, 0.8],
  [84, 30, 0.8],
];
/** The blaze whose embers hold the egg. */
const EGG_PILE = 0;
const IGNITE = 0.6;
const SPREAD = 0.32;
const GROW = 0.7;
const BURN = 2.1;
const DIE = 1.1;

/** When each act's parts happen, in seconds, and how long the loop runs. */
function plan(acts: Acts) {
  const fireOut = IGNITE + (BLAZES.length - 1) * SPREAD + GROW + BURN + DIE;
  const pass = acts === 1 ? 2.6 : acts === 2 ? fireOut + 1.6 : fireOut + 5.6;
  return { pass, loop: pass + 1.8 };
}

const ON = "opacity:1";
const OFF = "opacity:0";

function stops(acts: Acts) {
  const { pass, loop } = plan(acts);
  // The court comes back while the bird covers it.
  const resetFrom = pass + 0.42;
  const resetTo = pass + 0.72;
  const blazeAt = (i: number) => IGNITE + i * SPREAD;
  const blaze = (i: number): Stops => {
    const t = blazeAt(i);
    return [
      [t, "opacity:0;transform:scale(.2)"],
      [t + GROW, "opacity:1;transform:scale(1)"],
      [t + GROW + BURN, "opacity:1;transform:scale(1.05)"],
      [t + GROW + BURN + DIE, "opacity:0;transform:scale(.35)"],
    ];
  };
  const char = (i: number): Stops => {
    const t = blazeAt(i);
    return [
      [t, "opacity:0;transform:scale(.1)"],
      [t + GROW + BURN * 0.6, "opacity:1;transform:scale(1)"],
      [resetFrom, "opacity:1;transform:scale(1)"],
      [resetTo, "opacity:0;transform:scale(1)"],
    ];
  };
  const pile = (i: number): Stops => {
    const t = blazeAt(i) + GROW + BURN;
    return [
      [t, OFF],
      [t + DIE, ON],
      [resetFrom, ON],
      [resetTo, OFF],
    ];
  };
  const out = blazeAt(BLAZES.length - 1) + GROW + BURN + DIE;
  const charAll: Stops = [
    [out - 1.6, OFF],
    [out, ON],
    [resetFrom, ON],
    [resetTo, OFF],
  ];
  const smoke: Stops = [
    [IGNITE + 1.2, "opacity:0;transform:translateY(0)"],
    [IGNITE + 3, "opacity:.5;transform:translateY(-14px)"],
    [resetFrom, "opacity:.25;transform:translateY(-40px)"],
    [resetTo, "opacity:0;transform:translateY(-46px)"],
  ];
  const eggAt = blazeAt(EGG_PILE) + GROW + BURN + DIE;
  const hatch = out + 1.6;
  const egg: Stops = [
    [eggAt, "opacity:0;transform:rotate(0)"],
    [eggAt + 0.5, "opacity:1;transform:rotate(0)"],
    [hatch - 1.8, "opacity:1;transform:rotate(0)"],
    [hatch - 1.6, "opacity:1;transform:rotate(-9deg)"],
    [hatch - 1.4, "opacity:1;transform:rotate(8deg)"],
    [hatch - 1.2, "opacity:1;transform:rotate(0)"],
    [hatch - 0.8, "opacity:1;transform:rotate(-12deg)"],
    [hatch - 0.6, "opacity:1;transform:rotate(11deg)"],
    [hatch - 0.4, "opacity:1;transform:rotate(-6deg)"],
    [hatch, "opacity:1;transform:rotate(0)"],
    [resetFrom, "opacity:1;transform:rotate(0)"],
    [resetTo, "opacity:0;transform:rotate(0)"],
  ];
  // Drawn along the egg piece by piece (drawnPieces).
  const crack: Stops = [
    [hatch - 0.9, "stroke-dashoffset:1"],
    [hatch - 0.1, "stroke-dashoffset:0"],
  ];
  const shell: Stops = [
    [hatch, "opacity:1;transform:translate(0,0) rotate(0)"],
    [hatch + 0.5, "opacity:0;transform:translate(-5px,-9px) rotate(-60deg)"],
  ];
  // The hatchling: out of the egg, a moment's flutter, then off to the left, up and out of the frame.
  const chick: Stops = [
    [hatch, "opacity:0;transform:translate(50px,64px) scale(-.05,.05)"],
    [hatch + 0.3, "opacity:1;transform:translate(50px,61px) scale(-.16,.16)"],
    [hatch + 1, "opacity:1;transform:translate(47px,57px) scale(-.19,.19)"],
    [hatch + 2.4, "opacity:1;transform:translate(-22px,18px) scale(-.24,.24)"],
  ];
  const bird: Stops = [
    // Close to the camera and fast: the wing alone covers the court as it sweeps by.
    [pass, "opacity:1;transform:translate(-300px,64px) scale(4.2)"],
    [pass + 1.15, "opacity:1;transform:translate(420px,56px) scale(4.2)"],
  ];
  return { loop, blaze, char, pile, charAll, smoke, egg, crack, shell, chick, bird };
}

export default function HeatCheckStory({ acts }: { acts: Acts }) {
  const s = stops(acts);
  const id = `hc${acts}`;
  const run = (name: string, timing = "linear") => `${id}-${name} ${s.loop}s ${timing} infinite`;
  const burns = acts >= 2;
  // The little loops (the coals, the wingbeats) run inside the story's loop (littleLoops).
  const { loop, css: little } = littleLoops(id, s.loop);
  const coal = (i: number) => loop("coal", COAL, 1.1 + (i % 4) * 0.27, "ease-in-out");
  const wings = {
    near: loop("beat", WINGBEAT, 0.3, "ease-in-out"),
    far: loop("beat-late", WINGBEAT_LATE, 0.3, "ease-in-out"),
  };
  // The fire rising: its frames shown in turn, a turn every 0.9s.
  const flames = fireFrames().map((frame, k) => loop(`flame${k}`, frame, 0.9));
  BLAZES.forEach((_, i) => coal(i));
  const css = [
    keyframes(`${id}-bird`, s.loop, s.bird),
    ...(burns
      ? [
          ...BLAZES.flatMap((_, i) => [
            keyframes(`${id}-blaze${i}`, s.loop, s.blaze(i)),
            keyframes(`${id}-char${i}`, s.loop, s.char(i)),
            keyframes(`${id}-pile${i}`, s.loop, s.pile(i)),
          ]),
          keyframes(`${id}-charall`, s.loop, s.charAll),
          keyframes(`${id}-smoke`, s.loop, s.smoke),
        ]
      : []),
    ...(acts === 3
      ? [
          keyframes(`${id}-egg`, s.loop, s.egg),
          ...drawnPieces(s.crack).map((stops, j) => keyframes(`${id}-crack${j}`, s.loop, stops)),
          keyframes(`${id}-shell`, s.loop, s.shell),
          keyframes(`${id}-chick`, s.loop, s.chick),
        ]
      : []),
    little(),
  ].join("");
  const fillBox = { transformBox: "fill-box", transformOrigin: "50% 100%" } as const;
  return (
    <svg
      className="court-story pointer-events-none absolute inset-0 h-full w-full"
      // When effects are still, it holds just before the bird crosses: the whole act on the court at once.
      style={{ "--fx-still": `${-(plan(acts).pass - STILL_BEFORE)}s` } as CSSProperties}
      viewBox="0 0 100 100"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden
    >
      <style>{css}</style>
      <StoryDefs />

      {burns && (
        <>
          {/* The burnt floor: scorched rings spreading from each blaze, ragged at the edge, then all of it. */}
          <g filter="url(#hc-ragged)">
            {BLAZES.map(([x, y, k], i) => (
              <circle
                key={i}
                cx={x}
                cy={y}
                r={27 * k}
                fill="url(#hc-scorch)"
                style={{ animation: run(`char${i}`), opacity: 0, transformBox: "fill-box", transformOrigin: "center" }}
              />
            ))}
          </g>
          <rect
            x={-20}
            y={-20}
            width={140}
            height={140}
            fill="url(#hc-charred)"
            style={{ animation: run("charall"), opacity: 0 }}
          />

          {/* What's left: piles of embers glowing where each blaze burned. */}
          {BLAZES.map(([x, y, k], i) => (
            <g key={i} style={{ animation: run(`pile${i}`), opacity: 0 }}>
              <ellipse cx={x} cy={y} rx={7 * k} ry={2.6 * k} fill="url(#hc-glow)" />
              <g style={coal(i)} filter="url(#hc-coals)">
                {COALS.map(([dx, dy, r], j) => {
                  // Each pile turned and spread a little differently.
                  const flip = i % 2 ? -1 : 1;
                  const spread = 1 + (i % 3) * 0.15;
                  return (
                    <ellipse
                      key={j}
                      cx={x + dx * k * flip * spread}
                      cy={y + dy * k * spread}
                      rx={r * k * (1 + ((i + j) % 3) * 0.12)}
                      ry={r * 0.62 * k}
                      fill="url(#hc-coal)"
                    />
                  );
                })}
              </g>
            </g>
          ))}

          {/* Smoke drifting up off the ashes. */}
          <g style={{ animation: run("smoke"), opacity: 0 }} filter="url(#hc-smoke)">
            {[
              [30, 55],
              [52, 48],
              [70, 58],
              [42, 70],
            ].map(([x, y], i) => (
              <ellipse key={i} cx={x} cy={y} rx={12} ry={7} fill="#3F3A36" opacity={0.55} />
            ))}
          </g>

          {/* The fire itself, its torn texture rising a frame at a time (Flicker); the blazes grow and die in it. */}
          <g style={{ mixBlendMode: "screen" }}>
            <Flicker filter="hc-fire" frames={flames}>
              {BLAZES.map(([x, y, k], i) => (
                <g key={i} style={{ animation: run(`blaze${i}`, "ease-in-out"), opacity: 0, ...fillBox }}>
                  <ellipse cx={x} cy={y} rx={9 * k} ry={3 * k} fill="url(#hc-glow)" />
                  {TONGUES.map(([dx, dy, h, w], j) => (
                    <path key={j} d={flame(x + dx * k, y + dy * k, h * k, w * k)} fill="url(#hc-flame)" />
                  ))}
                </g>
              ))}
            </Flicker>
          </g>
        </>
      )}

      {acts === 3 && (
        <>
          {/* The egg in the embers: it rocks, cracks, and the top of the shell pops off. */}
          <g style={{ animation: run("egg"), opacity: 0, transformBox: "fill-box", transformOrigin: "50% 100%" }}>
            <ellipse cx={50} cy={63.5} rx={2.6} ry={3.4} fill="url(#hc-egg)" filter="url(#hc-eggglow)" />
            <Drawn
              d="M47.6 62.6 L48.8 61.8 L49.6 62.9 L50.6 61.7 L51.5 62.8 L52.4 62"
              stroke="#FDE68A"
              strokeWidth={0.35}
              fill="none"
              pieces={Array.from({ length: PIECES }, (_, j) => ({ animation: run(`crack${j}`), opacity: 0 }))}
            />
            <path
              d="M47.6 62.6 L48.8 61.8 L49.6 62.9 L50.6 61.7 L51.5 62.8 L52.4 62 C52.2 60.6 51.2 60.1 50 60.1 C48.8 60.1 47.8 60.8 47.6 62.6 Z"
              fill="url(#hc-egg)"
              style={{ animation: run("shell"), transformBox: "fill-box", transformOrigin: "50% 100%" }}
            />
          </g>
          {/* The hatchling flies off to the left. */}
          <g style={{ animation: run("chick"), opacity: 0 }}>
            <FireBird wings={wings} />
          </g>
        </>
      )}

      {/* The bird sweeping across, close to the camera. */}
      <g
        style={{
          animation: run("bird"),
          transform: "translate(-300px,64px) scale(4.2)",
        }}
      >
        <FireBird wings={wings} />
      </g>
    </svg>
  );
}

/** A pile's coals around its middle: [dx, dy, radius]. */
const COALS: [number, number, number][] = [
  [-3.5, 0.4, 1.3],
  [-1, -0.6, 1.6],
  [1.8, 0.2, 1.4],
  [4, 0.8, 1],
  [-5.2, 1.1, 0.8],
  [0.4, 1.2, 1.1],
  [6.2, 1.6, 0.6],
  [-2.4, 2, 0.7],
  [2.6, -1.4, 0.7],
];
/** A blaze's tongues of flame: [dx, dy, height, half-width], the low ones licking out from its foot. */
const TONGUES: [number, number, number, number][] = [
  [-5, 0, 16, 3.6],
  [0, -0.5, 24, 4.6],
  [5, 0.3, 15, 3.6],
  [-9, 1.2, 9, 2.6],
  [9, 1, 10, 2.6],
  [-2.5, 2.4, 7, 2.4],
  [3, 2.6, 6, 2.2],
  [-12, 2.2, 5, 1.8],
  [12, 2.4, 5, 1.8],
];

/** A flame: a teardrop rising from (x, y), h tall and 2w across at its widest. */
function flame(x: number, y: number, h: number, w: number): string {
  return `M${x} ${y} C${x - w} ${y} ${x - w * 1.15} ${y - h * 0.4} ${x} ${y - h} C${x + w * 1.15} ${y - h * 0.4} ${x + w} ${y} ${x} ${y} Z`;
}

/** Gradients and filters: real-looking fire (flame shapes torn by rising noise), coals, char, smoke. */
function StoryDefs() {
  return (
    <defs>
      {/* The fire, a frame of its rising texture each (Flicker). */}
      {Array.from({ length: FIRE_FRAMES }, (_, k) => (
        <filter key={k} id={`hc-fire${k}`} x="-50%" y="-80%" width="200%" height="260%" primitiveUnits="userSpaceOnUse">
          <feTurbulence type="fractalNoise" baseFrequency="0.09 0.18" numOctaves="2" seed="3" result="n" />
          <feOffset in="n" dy={(-30 * k) / FIRE_FRAMES} result="m" />
          <feDisplacementMap
            in="SourceGraphic"
            in2="m"
            scale="7"
            xChannelSelector="R"
            yChannelSelector="G"
            result="d"
          />
          <feGaussianBlur in="d" stdDeviation="0.35" result="b" />
          <feGaussianBlur in="d" stdDeviation="2.2" result="glow" />
          <feMerge>
            <feMergeNode in="glow" />
            <feMergeNode in="b" />
          </feMerge>
        </filter>
      ))}
      <filter id="hc-ragged" x="-20%" y="-20%" width="140%" height="140%" primitiveUnits="userSpaceOnUse">
        <feTurbulence type="fractalNoise" baseFrequency="0.12" numOctaves="2" seed="7" result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale="6" xChannelSelector="R" yChannelSelector="G" />
      </filter>
      <filter id="hc-coals" x="-30%" y="-60%" width="160%" height="220%">
        <feGaussianBlur stdDeviation="0.25" result="b" />
        <feGaussianBlur stdDeviation="1" result="g" />
        <feMerge>
          <feMergeNode in="g" />
          <feMergeNode in="b" />
        </feMerge>
      </filter>
      <filter id="hc-smoke" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="3.5" />
      </filter>
      <filter id="hc-eggglow" x="-100%" y="-100%" width="300%" height="300%">
        <feGaussianBlur in="SourceGraphic" stdDeviation="1.2" result="g" />
        <feMerge>
          <feMergeNode in="g" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
      <linearGradient id="hc-flame" x1="0" y1="1" x2="0" y2="0">
        <stop offset="0" stopColor="#FFF7D6" />
        <stop offset=".18" stopColor="#FFD23F" />
        <stop offset=".45" stopColor="#FF7A00" />
        <stop offset=".75" stopColor="#C81D00" stopOpacity=".85" />
        <stop offset="1" stopColor="#5A0A00" stopOpacity="0" />
      </linearGradient>
      <radialGradient id="hc-glow" cx=".5" cy=".5" r=".5">
        <stop offset="0" stopColor="#FF8A1F" stopOpacity=".85" />
        <stop offset="1" stopColor="#FF4500" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="hc-coal" cx=".45" cy=".4" r=".6">
        <stop offset="0" stopColor="#FFE9A8" />
        <stop offset=".35" stopColor="#FF8A1F" />
        <stop offset=".75" stopColor="#B91C1C" />
        <stop offset="1" stopColor="#2A0A04" />
      </radialGradient>
      <radialGradient id="hc-scorch" cx=".5" cy=".5" r=".5">
        <stop offset="0" stopColor="#0E0806" />
        <stop offset=".86" stopColor="#170C08" />
        <stop offset=".94" stopColor="#5A1D0B" stopOpacity=".9" />
        <stop offset="1" stopColor="#C2410C" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="hc-egg" cx=".38" cy=".35" r=".7">
        <stop offset="0" stopColor="#FFF1C2" />
        <stop offset=".45" stopColor="#F59E0B" />
        <stop offset="1" stopColor="#9A3412" />
      </radialGradient>
      <pattern id="hc-ash" width="13" height="11" patternUnits="userSpaceOnUse">
        <rect width="13" height="11" fill="#100A07" />
        <circle cx={2} cy={3} r={0.6} fill="#3A3330" opacity={0.6} />
        <circle cx={9} cy={2} r={0.4} fill="#57534E" opacity={0.45} />
        <circle cx={11} cy={8} r={0.7} fill="#2A2421" opacity={0.7} />
        <circle cx={5} cy={8.5} r={0.35} fill="#C2410C" opacity={0.35} />
      </pattern>
      <radialGradient id="hc-charred-glow" cx=".5" cy=".7" r=".7">
        <stop offset="0" stopColor="#3B1208" stopOpacity=".55" />
        <stop offset="1" stopColor="#000" stopOpacity="0" />
      </radialGradient>
      <pattern id="hc-charred" width="140" height="140" patternUnits="userSpaceOnUse" x="-20" y="-20">
        <rect width="140" height="140" fill="url(#hc-ash)" />
        <rect width="140" height="140" fill="url(#hc-charred-glow)" />
      </pattern>
    </defs>
  );
}
