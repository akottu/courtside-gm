import type { CSSProperties } from "react";

/** A number from 0 to 1 for piece i's trait k: the same on the server and in the browser. */
const rand = (i: number, k: number) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/**
 * Sheets of confetti, each falling at its own speed (seconds to cross the floor) and swaying its own way: a whole
 * sheet moves as one, so the browser moves it without the main thread (pieces each on their own timing kept it
 * working out styles again nearly every frame). A third of the pieces tumble, on one shared beat, half one way and
 * half the other (the court-confetti-spin classes in globals.css); every tumbling piece still costs the main thread
 * a little, so the rest hang at a slant of their own, caught mid-flip.
 */
const SHEETS = [
  { fall: 2.6, sway: 9, swayFor: 2.8 },
  { fall: 3.0, sway: 6, swayFor: 3.4 },
  { fall: 3.4, sway: 11, swayFor: 3.1 },
  { fall: 3.8, sway: 7, swayFor: 3.7 },
  { fall: 4.2, sway: 10, swayFor: 2.6 },
];
/** A third of the pieces tumble: half one way, half the other. */
const spinOf = (r: number) => (r < 1 / 6 ? "court-confetti-spin" : r < 1 / 3 ? "court-confetti-spin-back" : "");
const PER_SHEET = 28;

const PIECES = Array.from({ length: SHEETS.length * PER_SHEET }, (_, i) => ({
  sheet: i % SHEETS.length,
  left: rand(i, 1) * 100,
  // Kept clear of the sheet's seam (97% down), so no piece is cut where the sheet repeats.
  top: rand(i, 2) * 97,
  tilt: Math.round(rand(i, 3) * 360),
  axis: (rand(i, 6) - 0.5).toFixed(2),
  w: 4 + Math.round(rand(i, 7) * 3),
  h: 7 + Math.round(rand(i, 8) * 5),
  round: i % 7 === 0,
  spin: spinOf(rand(i, 5)),
  // A still piece's slant: turned partway over on its own axis.
  flip: Math.round(rand(i, 4) * 160 - 80),
  color: i,
}));

/**
 * Tier V's confetti: a steady fall of it in the court's own colors over the whole floor that never stops or starts
 * over. Each sheet is two floors tall, the same pieces in both halves, and falls one floor and starts again: the
 * floor always shows one copy or the other, so the loop has no seam.
 */
export default function CourtConfetti({ colors }: { colors: string[] }) {
  return (
    <div className="court-story pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {SHEETS.map((s, k) => (
        <div
          key={k}
          className="court-confetti-sway absolute inset-0"
          style={{ animationDuration: `${s.swayFor}s`, "--sw": `${s.sway}px` } as CSSProperties}
        >
          <div
            className="court-confetti-fall absolute inset-x-0 top-0 h-[200%]"
            style={{ animationDuration: `${s.fall}s` }}
          >
            {[0, 50].map((half) =>
              PIECES.filter((p) => p.sheet === k).map((p) => (
                <div
                  key={`${half}-${p.color}`}
                  className="absolute"
                  style={{
                    left: `${p.left}%`,
                    top: `${half + p.top / 2}%`,
                    transform: `rotate(${p.tilt}deg)${p.spin ? "" : ` rotateX(${p.flip}deg)`}`,
                  }}
                >
                  <div
                    className={p.spin || undefined}
                    style={
                      {
                        width: p.round ? p.w + 1 : p.w,
                        height: p.round ? p.w + 1 : p.h,
                        borderRadius: p.round ? "50%" : 1,
                        background: colors[p.color % colors.length],
                        "--ax": p.axis,
                      } as CSSProperties
                    }
                  />
                </div>
              )),
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
