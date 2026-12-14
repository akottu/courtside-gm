"use client";

/**
 * Tab bar for switching between rosters: on a phone (hidden from md up, where the rosters sit side by side), or
 * at every size with `always` (the draft board, which shows one court at a time). Same look as the online match
 * board's switcher.
 */
export interface RosterTab<T extends string> {
  id: T;
  label: string;
  /** Small right-hand note, e.g. "3/5". */
  meta?: string;
  /** Classes for the selected state (background + text color). */
  activeClass: string;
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
          className={`flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
            value === t.id ? t.activeClass : "text-neutral-500 hover:text-neutral-300"
          }`}
        >
          <span className="truncate">{t.label}</span>
          {t.meta && <span className="shrink-0 font-mono text-3xs font-semibold opacity-70">{t.meta}</span>}
        </button>
      ))}
    </div>
  );
}
