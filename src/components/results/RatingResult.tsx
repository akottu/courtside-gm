"use client";

import { MODE_INFO } from "@/components/home/modeInfo";
import Icon from "@/components/ui/Icon";
import { DIFFICULTY_LABELS } from "@/domain/cpu/cpu";
import type { CpuRatingResult } from "@/domain/cpu/cpuRating";

/** "Standard rating 1012 → 1044 (+32) · vs Legend, rated 2093", under a rated CPU game's result. */
export default function RatingResult({ rating }: { rating: CpuRatingResult }) {
  const up = rating.change >= 0;
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-1.5 text-xs text-neutral-400">
      <span>{MODE_INFO[rating.format]?.name ?? "Mode"} rating</span>
      <span className="font-num text-neutral-300">{rating.before}</span>
      {/* The arrow as an icon, centered on the numbers' line (a text "→" sits low in the condensed face). */}
      <Icon name="arrow_forward" className="text-neutral-500" />
      <span className="font-num font-bold text-white">{rating.after}</span>
      <span className={`font-num font-bold ${up ? "text-emerald-400" : "text-red-400"}`}>
        ({up ? "+" : "−"}
        {Math.abs(rating.change)})
      </span>
      {rating.steps ? (
        <span className="text-neutral-500">
          ·{" "}
          {rating.steps
            .map(
              (s) =>
                `${s.won ? "beat" : "lost to"} ${DIFFICULTY_LABELS[s.tier] ?? s.tier} (${s.cpuRating}) ${s.change >= 0 ? "+" : "−"}${Math.abs(s.change)}`,
            )
            .join(", ")}
        </span>
      ) : (
        <span className="text-neutral-500">
          · vs {DIFFICULTY_LABELS[rating.tier] ?? rating.tier}, rated {rating.cpuRating}
        </span>
      )}
    </div>
  );
}
