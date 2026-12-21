import type { CSSProperties, ReactNode } from "react";

/**
 * The stage a court's story plays on: a 100 x 100 square over the floor (cropped to it, never stretched), hidden for
 * anyone who prefers less motion (.court-story). `css` is read once the story's art has been laid out (each
 * animation's keyframes are collected as the art asks for them).
 */
export default function StoryStage({
  css,
  still,
  children,
}: {
  css: () => string;
  /** Seconds into the loop it holds on when effects are still (globals.css, "Effects"): its best moment. */
  still: number;
  children: ReactNode;
}) {
  return (
    <svg
      className="court-story pointer-events-none absolute inset-0 h-full w-full"
      style={{ "--fx-still": `${-still}s` } as CSSProperties}
      viewBox="0 0 100 100"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden
    >
      <style>{css()}</style>
      {children}
    </svg>
  );
}
