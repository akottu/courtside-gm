"use client";

import { useEffectsLevel } from "@/hooks/useEffectsLevel";
import { EFFECTS_LABELS, EFFECTS_LEVELS, type EffectsLevel } from "@/domain/progression/effects";
import DeviceSetting from "./DeviceSetting";

const NAMES = Object.fromEntries(EFFECTS_LEVELS.map((l) => [l, EFFECTS_LABELS[l].name])) as Record<
  EffectsLevel,
  string
>;

/** How much courts and banners move: Full, Moments only (the default) or Off. Kept by this browser. */
export default function EffectsSetting() {
  const [level, setLevel] = useEffectsLevel();
  return (
    <DeviceSetting
      id="effects-h"
      title="Court and banner effects"
      note={`${EFFECTS_LABELS[level].note} On this device.`}
      choices={EFFECTS_LEVELS}
      labels={NAMES}
      value={level}
      onChange={setLevel}
    />
  );
}
