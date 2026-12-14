import type { CSSProperties, ReactNode } from "react";

/**
 * Fire drawn once for each frame of its rising texture (the filters `${filter}0` up to `${filter}${n - 1}`, each
 * its noise risen a little further) and shown a frame at a time (`frames`: each copy's little loop, fireFrames in
 * storyKit). Nothing inside may move: whatever is under a filter is drawn again whenever it changes.
 */
export default function Flicker({
  filter,
  frames,
  style,
  children,
}: {
  filter: string;
  frames: CSSProperties[];
  style?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <>
      {frames.map((frame, k) => (
        <g key={k} filter={`url(#${filter}${k})`} style={{ ...style, ...frame }}>
          {children}
        </g>
      ))}
    </>
  );
}
