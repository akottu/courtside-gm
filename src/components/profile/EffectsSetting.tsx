"use client";

import { useEffectsLevel } from "@/hooks/useEffectsLevel";
import { EFFECTS_LABELS, EFFECTS_LEVELS } from "@/domain/progression/effects";

/** How much courts and banners move: Full, Moments only (the default) or Off. Kept by this browser. */
export default function EffectsSetting() {
  const [level, setLevel] = useEffectsLevel();
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-neutral-800 bg-neutral-900/60 px-4 py-3">
      <div className="min-w-0">
        <p id="effects-h" className="text-sm font-semibold text-white">
          Court and banner effects
        </p>
        <p className="text-2xs text-neutral-500">{EFFECTS_LABELS[level].note} On this device.</p>
      </div>
      <div role="radiogroup" aria-labelledby="effects-h" className="grid grid-cols-3 gap-1 rounded-lg bg-black/30 p-1">
        {EFFECTS_LEVELS.map((l) => (
          <button
            key={l}
            type="button"
            role="radio"
            aria-checked={level === l}
            onClick={() => setLevel(l)}
            className={`min-h-9 rounded-md px-2 text-xs font-semibold transition ${
              level === l ? "bg-brand-500/20 text-brand-300" : "text-neutral-400 hover:text-neutral-200"
            }`}
          >
            {EFFECTS_LABELS[l].name}
          </button>
        ))}
      </div>
    </div>
  );
}
