import type { CSSProperties, ReactNode } from "react";

/** A number from 0 to 1 for item i's trait k: the same on the server and in the browser. */
export const rand = (i: number, k: number) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/**
 * The stage a Premium banner's scene plays on: a 400 x 50 strip, as tall as the banner (or, on a taller banner, along
 * its bottom) and never stretched. A wide banner shows more of it either side, so anything that runs the whole width
 * is drawn three times over (Wide). Hidden for anyone who prefers less motion (.banner-motion). `css` holds the
 * scene's own keyframes.
 */
export default function SceneStage({ css, children }: { css: string; children: ReactNode }) {
  return (
    <svg
      className="banner-motion pointer-events-none absolute inset-0 h-full w-full"
      // Held still (globals.css, "Effects"), a scene shows the moment 0.8s in: its fireworks, shooting stars and
      // flames caught mid-way rather than not yet started.
      style={{ "--fx-still": "-0.8s" } as CSSProperties}
      viewBox="0 0 400 50"
      preserveAspectRatio="xMidYMax meet"
      overflow="visible"
      aria-hidden
    >
      <style>{css}</style>
      {children}
    </svg>
  );
}

/** Something that runs the banner's whole width, drawn again either side for a wide banner. */
export function Wide({ children }: { children: ReactNode }) {
  return (
    <>
      {[-400, 0, 400].map((dx) => (
        <g key={dx} transform={`translate(${dx} 0)`}>
          {children}
        </g>
      ))}
    </>
  );
}
