import type { CSSProperties } from "react";

/** A number from 0 to 1 for piece i's trait k: the same on the server and in the browser. */
const rand = (i: number, k: number) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const PIECES = Array.from({ length: 140 }, (_, i) => ({
  left: rand(i, 1) * 100,
  delay: rand(i, 2) * 1.5,
  fall: (["a", "b", "c"] as const)[i % 3],
  dx: (rand(i, 3) - 0.5) * 60,
  sway: 6 + rand(i, 4) * 10,
  spin: 0.6 + rand(i, 5) * 0.9,
  axis: (rand(i, 6) - 0.5).toFixed(2),
  w: 4 + Math.round(rand(i, 7) * 3),
  h: 7 + Math.round(rand(i, 8) * 5),
  round: i % 7 === 0,
  color: i,
}));

/**
 * Tier V's confetti: every few seconds a burst of it in the court's own colors rains down over the whole floor,
 * fluttering as it falls. HTML pieces moved with transforms, so the browser can draw them off the main thread.
 */
export default function CourtConfetti({ colors }: { colors: string[] }) {
  return (
    <div className="court-story pointer-events-none absolute inset-0 overflow-hidden" style={{ containerType: "size" }}>
      {PIECES.map((p) => (
        <div
          key={p.color}
          className={`court-confetti-${p.fall} absolute top-0`}
          style={
            {
              left: `${p.left}%`,
              animationDelay: `${p.delay}s`,
              "--dx": `${p.dx}px`,
              "--sw": `${p.sway}px`,
            } as CSSProperties
          }
        >
          <div
            className="court-confetti-spin"
            style={
              {
                width: p.round ? p.w + 1 : p.w,
                height: p.round ? p.w + 1 : p.h,
                borderRadius: p.round ? "50%" : 1,
                background: colors[p.color % colors.length],
                animationDuration: `${p.spin}s`,
                "--ax": p.axis,
              } as CSSProperties
            }
          />
        </div>
      ))}
    </div>
  );
}
