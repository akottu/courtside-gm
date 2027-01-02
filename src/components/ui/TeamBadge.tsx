"use client";

import { useId } from "react";
import { JERSEY_PATH } from "@/domain/players/jerseyColors";
import Icon from "./Icon";
import type { DailyTheme } from "@/domain/progression/dailyThemes";
import { poolMark } from "./poolMarks";
import { poolName } from "@/domain/players/pools";
import ModeName from "@/components/kit/ModeName";

const SHIELD = "M50 5 L89 17 L89 49 Q89 79 50 95 Q11 79 11 49 L11 17 Z";

/**
 * A team crest drawn from three colours: the shield in the main colour, a
 * sash in the second, trimmed in the third. 1em square, like an icon.
 */
export function TeamBadge({
  colors,
  className = "",
  title,
}: {
  colors: [string, string, string];
  className?: string;
  title?: string;
}) {
  const clip = useId();
  const [main, second, trim] = colors;
  return (
    <svg
      viewBox="0 0 100 100"
      width="1em"
      height="1em"
      className={`inline-block shrink-0 align-[-0.14em] ${className}`}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
    >
      {title && <title>{title}</title>}
      <defs>
        <clipPath id={clip}>
          <path d={SHIELD} />
        </clipPath>
      </defs>
      <path d={SHIELD} fill={main} />
      <g clipPath={`url(#${clip})`}>
        {/* The sash, edged in the trim colour */}
        <path d="M-5 74 L105 22 L105 46 L-5 98 Z" fill={trim} />
        <path d="M-5 79 L105 27 L105 41 L-5 93 Z" fill={second} />
      </g>
      <path d={SHIELD} fill="none" stroke={trim} strokeWidth="6" strokeLinejoin="round" />
    </svg>
  );
}

/** A small jersey with a number on it, for the jersey-number pools. */
export function NumberJersey({ number, className = "" }: { number: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      width="1em"
      height="1em"
      className={`inline-block shrink-0 align-[-0.14em] ${className}`}
      aria-hidden
    >
      <path d={JERSEY_PATH} fill="#3F3F46" stroke="#A1A1AA" strokeWidth="4" strokeLinejoin="round" />
      <text
        x="50"
        y="62"
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize={number.length > 1 ? 34 : 40}
        fontWeight="900"
        fill="#FFFFFF"
        fontFamily="ui-sans-serif, system-ui, sans-serif"
      >
        {number}
      </text>
    </svg>
  );
}

/** A rivalry's crest: the shield split down the middle between the two teams. */
export function SplitBadge({
  left,
  right,
  className = "",
  title,
}: {
  left: [string, string, string];
  right: [string, string, string];
  className?: string;
  title?: string;
}) {
  const clip = useId();
  return (
    <svg
      viewBox="0 0 100 100"
      width="1em"
      height="1em"
      className={`inline-block shrink-0 align-[-0.14em] ${className}`}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
    >
      {title && <title>{title}</title>}
      <defs>
        <clipPath id={clip}>
          <path d={SHIELD} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        <rect x="0" y="0" width="50" height="100" fill={left[0]} />
        <rect x="50" y="0" width="50" height="100" fill={right[0]} />
        {/* Each half carries its team's second colour as a band */}
        <rect x="0" y="40" width="50" height="16" fill={left[1]} />
        <rect x="50" y="40" width="50" height="16" fill={right[1]} />
        <rect x="47" y="0" width="6" height="100" fill="#FFFFFF" />
      </g>
      <path d={SHIELD} fill="none" stroke="#E4E4E7" strokeWidth="6" strokeLinejoin="round" />
    </svg>
  );
}

/** A position written on a small tag, for the position-only pools. */
export function PositionTag({ text, className = "" }: { text: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      width="1em"
      height="1em"
      className={`inline-block shrink-0 align-[-0.14em] ${className}`}
      aria-hidden
    >
      <rect x="2" y="10" width="96" height="80" rx="18" fill="#E4E4E7" />
      <text
        x="50"
        y="54"
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize={text.length > 1 ? 54 : 62}
        fontWeight="900"
        fill="#18181B"
        fontFamily="ui-sans-serif, system-ui, sans-serif"
        letterSpacing="-2"
      >
        {text}
      </text>
    </svg>
  );
}

/** A pool's own mark (see src/components/ui/poolMarks.ts): a crest, a split crest, a jersey, a position or an icon. */
export function PoolMark({ id, className = "", title }: { id: string; className?: string; title?: string }) {
  const mark = poolMark(id);
  switch (mark.kind) {
    case "crest":
      return <TeamBadge colors={mark.colors} className={className} title={title} />;
    case "split":
      return <SplitBadge left={mark.left} right={mark.right} className={className} title={title} />;
    case "jersey":
      return <NumberJersey number={mark.number} className={className} />;
    case "position":
      return <PositionTag text={mark.text} className={className} />;
    default:
      return <Icon name={mark.icon} className={className} title={title} />;
  }
}

/** A pool's mark and name on one line; the name truncates rather than wraps. */
export function PoolLabel({
  id,
  name,
  className = "",
  markClassName = "",
}: {
  id: string;
  name?: string;
  className?: string;
  markClassName?: string;
}) {
  const label = name ?? (id === "random" ? "Random Pool" : poolName(id));
  return (
    <span className={`inline-flex min-w-0 max-w-full items-center gap-1.5 align-bottom ${className}`}>
      <PoolMark id={id} className={markClassName} />
      <ModeName className="min-w-0 truncate">{label}</ModeName>
    </span>
  );
}

/** The mark for a daily pool. */
export function ThemeMark({
  theme,
  className = "",
}: {
  theme: Pick<DailyTheme, "id" | "emoji" | "colors" | "name">;
  className?: string;
}) {
  return <PoolMark id={theme.id} className={className} title={theme.name} />;
}
