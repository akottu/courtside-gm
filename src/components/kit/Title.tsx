import type { CSSProperties, ReactNode } from "react";

/**
 * The title's sizes: a run's or a big mode's header (Gauntlet, Cinderella, Survivor, The Cut), a page's one title,
 * and a message screen's or a game state's title ("Match not found", "Waiting for players").
 */
const SIZES = {
  hero: "text-[34px] tracking-tight sm:text-[40px]",
  page: "text-[30px] tracking-tight sm:text-[34px]",
  message: "text-2xl",
} as const;
export type TitleSize = keyof typeof SIZES;

/**
 * A page's or a screen's title, in the title font: the one place its font, weight and size are set. Callers give it a
 * colour and a layout class (a margin, `flex items-center gap-2` beside an icon); never a font or a size.
 */
export default function Title({
  as: Tag = "h1",
  size = "page",
  id,
  className = "",
  style,
  children,
}: {
  as?: "h1" | "h2" | "p";
  size?: TitleSize;
  id?: string;
  /** Colour and layout only (`text-white`, `mt-1`, `flex items-center gap-2`). */
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <Tag id={id} style={style} className={`font-title font-extrabold ${SIZES[size]} ${className}`}>
      {children}
    </Tag>
  );
}
