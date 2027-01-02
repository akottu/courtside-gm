import type { CSSProperties, ReactNode } from "react";

/** The label's sizes: over a page section, over a card (the default), in a dense card, in a table or a chip. */
const SIZES = {
  lg: "text-sm",
  md: "text-xs",
  sm: "text-2xs",
  xs: "text-3xs",
} as const;
export type EyebrowSize = keyof typeof SIZES;

/**
 * The small capitals label over a card or section ("Daily draft", "Play again", "Today's puzzles"): the one place
 * that label's font, size, case and spacing are set. Callers give it a colour and, when the label shares its line
 * with something (a countdown, a coin amount), a layout class; never a font or a size.
 */
export default function Eyebrow({
  as: Tag = "p",
  size = "md",
  id,
  className = "",
  style,
  children,
}: {
  as?: "p" | "h2" | "h3" | "span" | "div";
  size?: EyebrowSize;
  id?: string;
  /** Colour and layout only (`text-brand-400`, `flex justify-between`). */
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <Tag id={id} style={style} className={`font-label ${SIZES[size]} uppercase tracking-[0.14em] ${className}`}>
      {children}
    </Tag>
  );
}
