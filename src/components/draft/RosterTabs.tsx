"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import type { ReactNode } from "react";

/**
 * Tab bar for switching between rosters: on a phone (hidden from md up, where the rosters sit side by side), or
 * at every size with `always` (the draft board, which shows one court at a time). Same look as the online match
 * board's switcher. With `stats`, each tab is its roster's name over its numbers (money left, spots, power), so
 * both sides show at once.
 */
export interface RosterTab<T extends string> {
  id: T;
  label: string;
  /** Small right-hand note, e.g. "3/5" (a tab without stats), on the label's baseline. */
  meta?: string;
  /** The roster's numbers under its name: rosterTabStats (rosterStats.ts). */
  stats?: RosterStat[];
  /** Classes for the selected state (background + text color). */
  activeClass: string;
}

/** One number on a roster tab: its value in its own style (money, count, power) over a small capitals label. */
export interface RosterStat {
  label: string;
  value: ReactNode;
  /** The value's style and colour: font-money, font-num, font-power… */
  valueClass: string;
}

export default function RosterTabs<T extends string>({
  tabs,
  value,
  onChange,
  always = false,
  className = "",
}: {
  tabs: RosterTab<T>[];
  value: T;
  onChange: (id: T) => void;
  /** Shown at every size, not only on a phone. */
  always?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`flex gap-1 rounded-xl border border-neutral-800 bg-neutral-900/50 p-1 ${always ? "" : "md:hidden"} ${className}`}
      role="tablist"
    >
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          className={`flex min-w-0 flex-1 rounded-lg transition ${
            t.stats ? "flex-col items-stretch gap-1 px-2 py-2" : "items-baseline justify-center gap-1.5 py-2"
          } text-xs font-bold ${value === t.id ? t.activeClass : "text-neutral-500 hover:text-neutral-300"}`}
        >
          <span className="truncate text-center">{t.label}</span>
          {t.meta && !t.stats && <span className="shrink-0 font-num text-3xs font-semibold opacity-70">{t.meta}</span>}
          {t.stats && (
            <span className={`grid gap-1 ${t.stats.length === 2 ? "grid-cols-2" : "grid-cols-3"}`}>
              {t.stats.map((s) => (
                <span key={s.label} className="flex min-w-0 flex-col items-center">
                  <span className={`text-base leading-tight ${s.valueClass}`}>{s.value}</span>
                  <Eyebrow as="span" size="xs" className="text-neutral-500">
                    {s.label}
                  </Eyebrow>
                </span>
              ))}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
