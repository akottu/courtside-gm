import { EFFECTS_KEY, parseEffects, type EffectsLevel } from "@/domain/progression/effects";

/** This browser's effects setting (src/domain/progression/effects): the default when none is saved or storage is off. */
export function loadEffects(): EffectsLevel {
  try {
    return parseEffects(localStorage.getItem(EFFECTS_KEY));
  } catch {
    // Storage blocked (a private window): the default, which needs nothing saved.
    return parseEffects(null);
  }
}

/** Saves the setting; false if the browser wouldn't keep it (it still applies to this page). */
export function saveEffects(level: EffectsLevel): boolean {
  try {
    localStorage.setItem(EFFECTS_KEY, level);
    return true;
  } catch {
    return false;
  }
}
