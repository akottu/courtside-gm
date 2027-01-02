import type { CSSProperties, ReactNode } from "react";
import type { KIND_COLORS } from "@/domain/modes/modes";

/** A mode's kind, which sets its name's colour on a neutral surface (1v1 amber, Solo rose, Group lime, Puzzle violet). */
export type ModeKind = keyof typeof KIND_COLORS;

/**
 * The name's sizes: a home card's or a quick pick's heading, a big mode tile, an opponent choice, a kind's heading over
 * its modes, a small mode tile; `inline` takes the size of the line it sits in (a pool name in a meta line).
 */
/** Each kind's colour: a theme token (kit/theme.css), the same as KIND_COLORS in dark, a darker step in light. */
const KIND_CLASSES: Record<ModeKind, string> = {
  "1v1": "text-kind-1v1",
  Solo: "text-kind-solo",
  Group: "text-kind-group",
  Puzzle: "text-kind-puzzle",
};

const SIZES = {
  xl: "text-xl font-extrabold",
  lg: "text-lg",
  md: "text-[15px] sm:text-base",
  sm: "text-sm",
  xs: "text-[13px]",
  inline: "",
} as const;
export type ModeNameSize = keyof typeof SIZES;

/**
 * A mode's or a pool's name (and the other names you pick a game by: an opponent, a kind of game) in the mode font:
 * the one place that name's font and size are set. With `kind` it takes the kind's colour, for neutral surfaces (the
 * mode picker, saved games, history); without one it takes the colour the caller gives (white on the coloured home
 * cards; pools are never coloured by kind).
 */
export default function ModeName({
  as: Tag = "span",
  size = "inline",
  kind,
  id,
  className = "",
  style,
  children,
}: {
  as?: "span" | "h2" | "h3" | "p";
  size?: ModeNameSize;
  kind?: ModeKind;
  id?: string;
  /** Colour (when there's no `kind`) and layout only (`text-white`, `truncate`, `flex items-center gap-2`). */
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <Tag
      id={id}
      style={style}
      className={["font-mode", SIZES[size], kind && KIND_CLASSES[kind], className].filter(Boolean).join(" ")}
    >
      {children}
    </Tag>
  );
}
