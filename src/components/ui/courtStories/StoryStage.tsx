import type { ReactNode } from "react";

/**
 * The stage a court's story plays on: a 100 x 100 square over the floor (cropped to it, never stretched), hidden for
 * anyone who prefers less motion (.court-story). `css` is read once the story's art has been laid out (each
 * animation's keyframes are collected as the art asks for them).
 */
export default function StoryStage({ css, children }: { css: () => string; children: ReactNode }) {
  return (
    <svg
      className="court-story pointer-events-none absolute inset-0 h-full w-full"
      viewBox="0 0 100 100"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden
    >
      <style>{css()}</style>
      {children}
    </svg>
  );
}
