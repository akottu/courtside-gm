"use client";

import Icon from "@/components/ui/Icon";
import { useEffect, useState } from "react";

/**
 * "Blacktop rating   1015  →  1000  (−15)" after a rated game. Every part
 * sits in its own fixed-width column with tabular figures, so nothing shifts
 * while the new rating counts over from the old one. Older games that only
 * know the change show the label and the change.
 */
export default function RatingLine({
  label,
  change,
  after,
}: {
  label: string;
  change: number;
  after: number | null | undefined;
}) {
  const before = after == null ? null : after - change;
  const shown = useCountTo(before, after ?? null);
  const tone = change > 0 ? "text-emerald-400" : change < 0 ? "text-red-400" : "text-neutral-400";
  const diff = `(${change > 0 ? "+" : change < 0 ? "−" : "±"}${Math.abs(change)})`;
  return (
    <p className="mx-auto mt-2 grid w-fit grid-cols-[auto_4ch_1.25rem_4ch_6ch] items-baseline gap-x-2 text-sm font-num">
      <span className="pr-1 text-right font-semibold text-neutral-400">{label}</span>
      {before === null ? (
        <span className="col-span-3" />
      ) : (
        <>
          <span className="text-right font-num text-neutral-500">{before}</span>
          <span aria-hidden className="self-center text-center leading-none text-neutral-600">
            <Icon name="arrow_forward" />
          </span>
          <span className="text-right font-num font-bold text-white">{shown}</span>
        </>
      )}
      <span className={`text-left font-num font-bold ${tone}`}>{diff}</span>
    </p>
  );
}

/** Counts from `from` to `to` over a second, once. */
function useCountTo(from: number | null, to: number | null): number | null {
  const [value, setValue] = useState(from ?? to);
  useEffect(() => {
    if (from === null || to === null || from === to) {
      setValue(to);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 1000);
      const eased = 1 - (1 - t) ** 3;
      setValue(Math.round(from + (to - from) * eased));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [from, to]);
  return value;
}
