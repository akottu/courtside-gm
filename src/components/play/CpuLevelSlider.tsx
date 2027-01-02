"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import Icon from "@/components/ui/Icon";
import { CPU_TIER_COLORS, CPU_TIER_IDS, DIFFICULTY_LABELS, type CpuTier } from "@/domain/cpu/cpu";
import { CPU_STYLES } from "@/domain/cpu/cpuStyles";
import { CPU_START_RATINGS } from "@/domain/pvp/rating";

/** The ladder's colours (src/domain/cpu/cpu): Rookie yellow up to Legend red. */
export { CPU_TIER_COLORS };

const RANDOM_COLOR = "#a3a3a3";

/**
 * Which CPU you'll play: a sliding scale of the seven levels (drag, tap a
 * stop, or use the arrow keys), with that level's name, its play style
 * (src/domain/cpu/cpuStyles) and its current rating in this mode, plus a
 * Random choice that picks a level as you start.
 */
export default function CpuLevelSlider({
  level,
  onChange,
  ratings,
}: {
  level: CpuTier | "random";
  onChange: (level: CpuTier | "random") => void;
  /** Each level's live rating in this mode (falls back to its starting rating). */
  ratings: Record<string, number>;
}) {
  const random = level === "random";
  const index = random ? -1 : CPU_TIER_IDS.indexOf(level);
  const ratingOf = (t: CpuTier) => ratings[t] ?? CPU_START_RATINGS[t];
  const color = random ? RANDOM_COLOR : CPU_TIER_COLORS[level];
  const low = ratingOf(CPU_TIER_IDS[0]);
  const high = ratingOf(CPU_TIER_IDS[CPU_TIER_IDS.length - 1]);

  return (
    <div className="rounded-2xl border border-neutral-800 bg-[#0c0c0c] p-3.5">
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <Eyebrow size="xs" className="text-neutral-500">
            You&apos;ll play
          </Eyebrow>
          <p className="truncate text-lg font-extrabold leading-tight" style={{ color }}>
            {random ? "A random CPU" : `${DIFFICULTY_LABELS[level]} CPU`}
          </p>
          <p className="mt-0.5 text-xs text-neutral-400">
            {random ? (
              "Any of the seven, each with its own style"
            ) : (
              <>
                <span className="font-bold text-neutral-200">{CPU_STYLES[level].name}</span> · {CPU_STYLES[level].blurb}
              </>
            )}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <Eyebrow size="xs" className="text-neutral-500">
            Rating
          </Eyebrow>
          <p className="font-num text-lg font-bold leading-tight text-white">
            {random ? `${low}–${high}` : ratingOf(level)}
          </p>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-3">
        <div className="relative min-w-0 flex-1 py-2">
          {/* The scale: one stop per level, lit up to the one picked. */}
          <div className="flex gap-1" aria-hidden>
            {CPU_TIER_IDS.map((t, i) => (
              <span
                key={t}
                className="relative h-2.5 flex-1 rounded-full transition-colors"
                style={{ background: !random && i <= index ? CPU_TIER_COLORS[t] : "#262626" }}
              >
                {i === index && (
                  <span
                    className="absolute left-1/2 top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-[#0c0c0c] shadow-[0_0_0_2px_rgba(255,255,255,0.85)]"
                    style={{ background: CPU_TIER_COLORS[t] }}
                  />
                )}
              </span>
            ))}
          </div>
          {/* A real range input on top (invisible), so dragging, tapping and arrow keys all work. */}
          <input
            type="range"
            min={0}
            max={CPU_TIER_IDS.length - 1}
            step={1}
            value={random ? Math.floor(CPU_TIER_IDS.length / 2) : index}
            onChange={(e) => onChange(CPU_TIER_IDS[Number(e.target.value)])}
            aria-label="CPU level"
            aria-valuetext={random ? "Random" : `${DIFFICULTY_LABELS[level]}, rated ${ratingOf(level)}`}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
          <Eyebrow as="div" size="xs" className="mt-2 flex justify-between text-neutral-500">
            <span>Rookie</span>
            <span>Legend</span>
          </Eyebrow>
        </div>
        <button
          type="button"
          aria-pressed={random}
          onClick={() => onChange(random ? "starter" : "random")}
          className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition ${
            random
              ? "border-neutral-400 bg-neutral-800 text-white"
              : "border-neutral-700 text-neutral-300 hover:border-neutral-500"
          }`}
        >
          <Icon name="casino" /> Random
        </button>
      </div>
    </div>
  );
}
