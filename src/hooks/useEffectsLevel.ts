"use client";

import { useCallback, useEffect, useState } from "react";
import { loadEffects, saveEffects } from "@/data/effectsSetting";
import { DEFAULT_EFFECTS, EFFECTS_ATTR, type EffectsLevel } from "@/domain/progression/effects";

/** Tells every user of the hook on the page when the setting changes. */
const CHANGED = "cgm:effects-changed";

/**
 * The effects setting (src/domain/progression/effects) and a way to change it: saved in this browser and put on
 * <html data-fx> at once, so every court and banner on the page follows (globals.css, "Effects").
 */
export function useEffectsLevel(): [EffectsLevel, (level: EffectsLevel) => void] {
  const [level, setLevel] = useState<EffectsLevel>(DEFAULT_EFFECTS);
  useEffect(() => {
    const read = () => setLevel(loadEffects());
    read();
    window.addEventListener(CHANGED, read);
    return () => window.removeEventListener(CHANGED, read);
  }, []);
  const change = useCallback((next: EffectsLevel) => {
    saveEffects(next);
    document.documentElement.setAttribute(EFFECTS_ATTR, next);
    setLevel(next);
    window.dispatchEvent(new Event(CHANGED));
  }, []);
  return [level, change];
}
