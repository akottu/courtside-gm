"use client";

import { useEffect, useState, type ReactNode } from "react";
import { card } from "@/components/ui";
import Coins from "@/components/ui/Coins";

/** How long each pick shows before the card slides to the next. */
export const ROTATE_MS = 4000;

/**
 * One weekly-features card (Featured GMs, teams or games): a label and its coins, then its picks one at a time,
 * sliding to the next on its own every ROTATE_MS (`delayMs` staggers the cards so they don't all move at once).
 * Hovering or focusing it holds the pick; the bars under it are buttons to any pick. With reduced motion it doesn't
 * move on its own. The picks share one spot, so the card is as tall as the tallest and doesn't jump.
 */
export default function FeatureRotator({
  id,
  label,
  coins,
  items,
  empty,
  delayMs = 0,
  className = "",
}: {
  id: string;
  label: string;
  coins: number;
  items: { key: string; node: ReactNode }[];
  /** Shown when there are no picks. */
  empty: string;
  delayMs?: number;
  className?: string;
}) {
  const [shown, setShown] = useState(0);
  const [held, setHeld] = useState(false);
  const count = items.length;

  useEffect(() => {
    if (count < 2 || held) return;
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let timer: ReturnType<typeof setTimeout>;
    const next = (wait: number) => {
      timer = setTimeout(() => {
        setShown((i) => (i + 1) % count);
        next(ROTATE_MS);
      }, wait);
    };
    next(ROTATE_MS + delayMs);
    return () => clearTimeout(timer);
  }, [count, held, delayMs]);

  const at = count ? shown % count : 0;
  return (
    <section
      aria-labelledby={id}
      className={`${card} flex min-h-0 min-w-0 flex-col gap-1.5 px-4 py-3 ${className}`}
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <h2
        id={id}
        className="flex items-baseline justify-between gap-2 text-3xs font-bold uppercase tracking-[0.16em] text-neutral-500"
      >
        <span className="truncate">{label}</span>
        <span
          className="shrink-0 font-money font-bold normal-case tracking-normal text-brand-400"
          title={`${coins} coins for each feature`}
        >
          +<Coins amount={coins} />
        </span>
      </h2>
      {count === 0 ? (
        <p className="my-auto text-sm text-neutral-400">{empty}</p>
      ) : (
        <>
          <div className="relative grid min-h-0 flex-1 overflow-hidden">
            {items.map((item, i) => (
              <div
                key={item.key}
                aria-hidden={i !== at}
                // The picks not shown can't be tabbed to (React 18 has no inert prop: set the attribute).
                {...(i !== at ? ({ inert: "" } as object) : {})}
                className={`flex min-w-0 flex-col justify-center transition-[transform,opacity] duration-500 ease-out [grid-area:1/1] motion-reduce:transition-none ${
                  i === at
                    ? "translate-x-0 opacity-100"
                    : i < at
                      ? "-translate-x-full opacity-0"
                      : "translate-x-full opacity-0"
                }`}
              >
                {item.node}
              </div>
            ))}
          </div>
          {count > 1 && (
            <div className="mt-auto flex gap-1" role="group" aria-label={`${label}: pick one`}>
              {items.map((item, i) => (
                <button
                  key={item.key}
                  type="button"
                  aria-label={`Show ${i + 1} of ${count}`}
                  aria-current={i === at}
                  onClick={() => setShown(i)}
                  className="flex h-4 w-5 items-center"
                >
                  <span className={`h-[3px] w-full rounded-full ${i === at ? "bg-brand-400" : "bg-neutral-700"}`} />
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
