"use client";

import { useId } from "react";
import { JERSEY_PATH } from "@/lib/jerseyColors";
import { EmojiIcon } from "@/components/Icon";
import type { DailyTheme } from "@/lib/dailyThemes";

/**
 * A team crest drawn from three colours: the shield in the main colour, a
 * sash in the second, trimmed in the third. 1em square, like an icon.
 */
export function TeamBadge({ colors, className = "", title }: { colors: [string, string, string]; className?: string; title?: string }) {
  const clip = useId();
  const [main, second, trim] = colors;
  const shield = "M50 5 L89 17 L89 49 Q89 79 50 95 Q11 79 11 49 L11 17 Z";
  return (
    <svg viewBox="0 0 100 100" width="1em" height="1em" className={`inline-block shrink-0 align-[-0.14em] ${className}`} role={title ? "img" : undefined} aria-hidden={title ? undefined : true}>
      {title && <title>{title}</title>}
      <defs>
        <clipPath id={clip}>
          <path d={shield} />
        </clipPath>
      </defs>
      <path d={shield} fill={main} />
      <g clipPath={`url(#${clip})`}>
        {/* The sash, edged in the trim colour */}
        <path d="M-5 74 L105 22 L105 46 L-5 98 Z" fill={trim} />
        <path d="M-5 79 L105 27 L105 41 L-5 93 Z" fill={second} />
      </g>
      <path d={shield} fill="none" stroke={trim} strokeWidth="6" strokeLinejoin="round" />
    </svg>
  );
}

/** A small jersey with a number on it, for the jersey-number pools. */
export function NumberJersey({ number, className = "" }: { number: string; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" width="1em" height="1em" className={`inline-block shrink-0 align-[-0.14em] ${className}`} aria-hidden>
      <path d={JERSEY_PATH} fill="#3F3F46" stroke="#A1A1AA" strokeWidth="4" strokeLinejoin="round" />
      <text x="50" y="62" textAnchor="middle" dominantBaseline="middle" fontSize={number.length > 1 ? 34 : 40} fontWeight="900" fill="#FFFFFF" fontFamily="ui-sans-serif, system-ui, sans-serif">
        {number}
      </text>
    </svg>
  );
}

/** The mark for a daily pool: a team's crest, a jersey number, or an icon. */
export function ThemeMark({ theme, className = "" }: { theme: Pick<DailyTheme, "id" | "emoji" | "colors" | "name">; className?: string }) {
  if (theme.colors) return <TeamBadge colors={theme.colors} className={className} title={theme.name} />;
  const jersey = /^jersey-(\d+)$/.exec(theme.id);
  if (jersey) return <NumberJersey number={jersey[1]} className={className} />;
  return <EmojiIcon emoji={theme.emoji} className={className} />;
}
