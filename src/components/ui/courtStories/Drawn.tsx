import type { CSSProperties, SVGProps } from "react";

/**
 * A line drawn on piece by piece (drawnPieces in storyKit): the same path once per piece, each showing only its
 * own stretch of the line (a dash a piece long, set once) and fading in or out in turn.
 */
export default function Drawn({ pieces, style, ...path }: SVGProps<SVGPathElement> & { pieces: CSSProperties[] }) {
  const n = pieces.length;
  return (
    <>
      {pieces.map((piece, j) => (
        <path
          key={j}
          {...path}
          pathLength={1}
          strokeDasharray={`${1 / n} 1`}
          strokeDashoffset={-j / n}
          style={{ ...style, ...piece }}
        />
      ))}
    </>
  );
}
