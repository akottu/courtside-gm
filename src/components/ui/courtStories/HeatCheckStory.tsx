import { keyframes, type Stops } from "./storyKeyframes";

/**
 * Heat Check's story, played over the court an act at a time (tiers III to V):
 * 1. Sparks catch along the baseline and a wall of fire sweeps up the floor, leaving it charred and cracked.
 * 2. Embers drift up off the ashes.
 * 3. A phoenix rises out of the ashes, spreads its wings and the court comes back as it flies off.
 * Then a flash, and it starts again. The art is a 100x100 square that covers the court (cropped, never stretched).
 */

/** Where each ember rises from (mirrored side to side) and when it sets off after the fire passes. */
const EMBERS: [number, number][] = [
  [18, 0.0],
  [82, 0.19],
  [34, 0.38],
  [66, 0.57],
  [10, 0.76],
  [90, 0.95],
  [46, 1.14],
  [54, 1.33],
  [26, 1.52],
  [74, 1.71],
  [40, 1.9],
  [60, 2.09],
  [6, 2.28],
  [94, 2.47],
  [30, 2.66],
  [70, 2.85],
  [50, 3.04],
  [22, 3.23],
];

/** The timeline for 1 to 3 acts: the loop's length, then each element's stops. */
function timeline(acts: 1 | 2 | 3) {
  // The fire sweeps up from 0.8s to 3.8s; what follows depends on how many acts there are.
  const loop = acts === 1 ? 6 : acts === 2 ? 9.6 : 12.4;
  const charGone = acts === 1 ? [4.4, 5.2] : acts === 2 ? [8, 8.8] : [9.6, 10.6];
  const flash = acts === 1 ? 5.0 : acts === 2 ? 8.6 : 11.3;
  const hidden = "opacity:0";
  const front: Stops = [
    [0, "transform:translateY(125px);opacity:1"],
    [0.7, "transform:translateY(125px);opacity:1"],
    [3.8, "transform:translateY(-95px);opacity:1"],
    [charGone[0], "transform:translateY(-95px);opacity:1"],
    [charGone[1], "transform:translateY(-95px);opacity:0"],
  ];
  const sparks: Stops = [
    [0, hidden],
    [0.15, "opacity:1"],
    [0.9, "opacity:1"],
    [1.3, hidden],
  ];
  const flashStops: Stops = [
    [flash, hidden],
    [flash + 0.15, "opacity:.9"],
    [flash + 0.5, hidden],
  ];
  const embers = EMBERS.map(([, delay]): Stops => {
    if (acts < 2) return [[0, hidden]];
    const start = 3.8 + delay;
    return [
      [start, "opacity:0;transform:translate(0,0)"],
      [start + 0.3, "opacity:1;transform:translate(1.5px,-10px)"],
      [start + 1.1, "opacity:1;transform:translate(-1.5px,-34px)"],
      [start + 1.8, "opacity:.7;transform:translate(1.5px,-56px)"],
      [start + 2.3, "opacity:0;transform:translate(0,-70px)"],
    ];
  });
  const phoenix: Stops =
    acts < 3
      ? [[0, hidden]]
      : [
          [7.4, "opacity:0;transform:translateY(40px) scale(.2)"],
          [7.9, "opacity:1;transform:translateY(34px) scale(.3)"],
          [9.6, "opacity:1;transform:translateY(0) scale(.68)"],
          [10.6, "opacity:1;transform:translateY(-4px) scale(.72)"],
          [11.5, "opacity:0;transform:translateY(-80px) scale(.55)"],
        ];
  return { loop, front, sparks, flashStops, embers, phoenix };
}

export default function HeatCheckStory({ acts }: { acts: 1 | 2 | 3 }) {
  const t = timeline(acts);
  const id = `hc${acts}`;
  const run = (name: string) => `${id}-${name} ${t.loop}s linear infinite`;
  const css = [
    keyframes(`${id}-front`, t.loop, t.front),
    keyframes(`${id}-sparks`, t.loop, t.sparks),
    keyframes(`${id}-flash`, t.loop, t.flashStops),
    keyframes(`${id}-phoenix`, t.loop, t.phoenix),
    ...t.embers.map((stops, i) => keyframes(`${id}-ember${i}`, t.loop, stops)),
    // The wings beat on their own, faster, the whole time (they only show while the phoenix does).
    "@keyframes hc-flap{0%,100%{transform:scaleY(1)}50%{transform:scaleY(.55)}}",
    "@keyframes hc-flicker{0%,100%{opacity:1}50%{opacity:.55}}",
  ].join("");
  return (
    <svg
      className="court-story pointer-events-none absolute inset-0 h-full w-full"
      viewBox="0 0 100 100"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden
    >
      <style>{css}</style>
      <defs>
        <linearGradient id="hc-fire" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FDE047" />
          <stop offset=".35" stopColor="#FB923C" />
          <stop offset=".75" stopColor="#DC2626" />
          <stop offset="1" stopColor="#7F1D1D" />
        </linearGradient>
        <linearGradient id="hc-char" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7F1D1D" />
          <stop offset=".08" stopColor="#2A0F08" />
          <stop offset="1" stopColor="#120806" />
        </linearGradient>
        <pattern id="hc-ash" width="17" height="13" patternUnits="userSpaceOnUse">
          <circle cx={2} cy={3} r={0.5} fill="#57534E" opacity={0.45} />
          <circle cx={9.5} cy={1.5} r={0.3} fill="#78716C" opacity={0.4} />
          <circle cx={13} cy={8} r={0.55} fill="#57534E" opacity={0.35} />
          <circle cx={5.5} cy={10} r={0.35} fill="#F97316" opacity={0.3} />
          <circle cx={15.5} cy={12} r={0.3} fill="#F97316" opacity={0.25} />
        </pattern>
        <radialGradient id="hc-bird" cx=".5" cy=".55" r=".6">
          <stop offset="0" stopColor="#FEF08A" />
          <stop offset=".45" stopColor="#FB923C" />
          <stop offset="1" stopColor="#DC2626" />
        </radialGradient>
      </defs>

      {/* Sparks catching along the baseline. */}
      <g style={{ animation: run("sparks"), opacity: 0, filter: "drop-shadow(0 0 1.5px #F97316)" }}>
        {[10, 22, 34, 46, 54, 66, 78, 90].map((x, i) => (
          <circle
            key={x}
            cx={x}
            cy={i % 2 ? 93 : 96}
            r={1.8}
            fill="#FDE047"
            style={{ animation: `hc-flicker ${0.3 + i * 0.07}s ease-in-out infinite` }}
          />
        ))}
      </g>

      {/* The wall of fire, the charred floor behind it. */}
      <g style={{ animation: run("front"), transform: "translateY(125px)" }}>
        <path
          d="M-5 2 C2 -6 6 -8 8 -16 C12 -8 16 -6 18 2 C22 -7 26 -9 28 -18 C32 -9 36 -7 38 2 C42 -7 46 -10 50 -20 C54 -10 58 -7 62 2 C64 -7 68 -9 72 -18 C74 -9 78 -7 82 2 C84 -6 88 -8 92 -16 C94 -8 98 -6 105 2 Z"
          fill="#DC2626"
          opacity={0.8}
          style={{ animation: "hc-flicker .5s ease-in-out infinite" }}
        />
        <path
          d="M-5 0 C0 -10 4 -12 3 -22 C9 -12 12 -10 12 0 C16 -9 19 -10 19 -17 C25 -9 26 -6 26 0 C30 -11 34 -13 33 -26 C40 -13 42 -9 42 0 C46 -8 49 -10 50 -19 C51 -10 54 -8 58 0 C58 -9 60 -13 67 -26 C66 -13 70 -11 74 0 C74 -6 75 -9 81 -17 C81 -10 84 -9 88 0 C88 -10 91 -12 97 -22 C96 -12 100 -10 105 0 Z"
          fill="url(#hc-fire)"
        />
        <rect x={-5} y={0} width={110} height={230} fill="url(#hc-char)" opacity={0.94} />
        {/* Ash and glowing cracks in the burnt floor. */}
        <rect x={-5} y={6} width={110} height={224} fill="url(#hc-ash)" />
        <g stroke="#F97316" strokeWidth={0.5} fill="none" style={{ animation: "hc-flicker 1.3s ease-in-out infinite" }}>
          <path d="M14 18 L20 26 L17 33 L24 41" />
          <path d="M86 18 L80 26 L83 33 L76 41" />
          <path d="M38 52 L44 58 L41 66" />
          <path d="M62 52 L56 58 L59 66" />
          <path d="M8 70 L15 76 L12 84" />
          <path d="M92 70 L85 76 L88 84" />
        </g>
      </g>

      {/* Embers drifting up off the ashes. */}
      {EMBERS.map(([x], i) => (
        <circle
          key={i}
          cx={x}
          cy={92}
          r={i % 3 === 0 ? 1.5 : 1.05}
          fill={i % 2 ? "#FB923C" : "#FDE047"}
          style={{ animation: run(`ember${i}`), opacity: 0, filter: "drop-shadow(0 0 1.2px #F97316)" }}
        />
      ))}

      {/* The phoenix. */}
      <g
        style={{
          animation: run("phoenix"),
          opacity: 0,
          transformBox: "view-box",
          transformOrigin: "50px 55px",
          filter: "drop-shadow(0 0 2px #FB923C) drop-shadow(0 0 5px #DC2626)",
        }}
      >
        <g
          style={{
            animation: "hc-flap .7s ease-in-out infinite",
            transformBox: "view-box",
            transformOrigin: "50px 52px",
          }}
        >
          <path
            d="M50 52 C44 48 37 44 31 36 C27 31 24 27 22 24 C24 31 25 34 24 37 C21 35 18 34 15 34 C19 38 22 41 24 43 C21 43 18 44 16 45 C22 47 28 49 33 50 C29 52 27 53 25 55 C32 55 40 55 46 56 Z"
            fill="url(#hc-bird)"
          />
          <path
            d="M50 52 C56 48 63 44 69 36 C73 31 76 27 78 24 C76 31 75 34 76 37 C79 35 82 34 85 34 C81 38 78 41 76 43 C79 43 82 44 84 45 C78 47 72 49 67 50 C71 52 73 53 75 55 C68 55 60 55 54 56 Z"
            fill="url(#hc-bird)"
          />
        </g>
        {/* Tail flames, body and head. */}
        <path
          d="M50 60 C46 66 42 70 42 80 C46 74 48 72 49 70 C48 75 48 79 50 84 C52 79 52 75 51 70 C52 72 54 74 58 80 C58 70 54 66 50 60 Z"
          fill="url(#hc-bird)"
        />
        <ellipse cx={50} cy={55} rx={3.6} ry={7} fill="url(#hc-bird)" />
        <circle cx={50} cy={46.5} r={2.7} fill="#FDE047" />
        <path d="M50 49.5 L48.6 51.8 L51.4 51.8 Z" fill="#F97316" />
        <path d="M50 44 C49 40 47 38 45 37 C47 40 48 42 48.5 44.5 Z" fill="#FDE047" />
      </g>

      {/* The flash that resets the court. */}
      <rect x={-50} y={-50} width={200} height={200} fill="#FFF7ED" style={{ animation: run("flash"), opacity: 0 }} />
    </svg>
  );
}
