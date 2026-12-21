/**
 * How much courts and banners move (a setting in the profile, kept by each browser): Full plays every
 * animation as it always has; Moments only holds them still and plays them only when something happens; Off
 * holds them still for good. Unless it's Full, a court or banner shows its design at one moment, at no cost
 * to a phone.
 */
export const EFFECTS_LEVELS = ["full", "moments", "off"] as const;
export type EffectsLevel = (typeof EFFECTS_LEVELS)[number];

/** Until someone picks: still, with the moments. */
export const DEFAULT_EFFECTS: EffectsLevel = "moments";

export const EFFECTS_LABELS: Record<EffectsLevel, { name: string; note: string }> = {
  full: { name: "Full", note: "Courts and banners move all the time." },
  moments: { name: "Moments only", note: "Still, moving only when something happens." },
  off: { name: "Off", note: "Always still." },
};

/** A stored value as a level: anything else (nothing stored, an old value) is the default. */
export function parseEffects(value: string | null | undefined): EffectsLevel {
  return (EFFECTS_LEVELS as readonly string[]).includes(value ?? "") ? (value as EffectsLevel) : DEFAULT_EFFECTS;
}

/** The browser-storage key, and the attribute on <html> that the stylesheet reads (globals.css, "Effects"). */
export const EFFECTS_KEY = "cgm:effects";
export const EFFECTS_ATTR = "data-fx";

/**
 * The script that sets <html data-fx> before the page paints, so a court never starts moving and then stops (the
 * root layout runs it inline).
 */
export const EFFECTS_BOOT = `try{var v=localStorage.getItem(${JSON.stringify(EFFECTS_KEY)});document.documentElement.setAttribute(${JSON.stringify(EFFECTS_ATTR)},${JSON.stringify(EFFECTS_LEVELS)}.indexOf(v)>=0?v:${JSON.stringify(DEFAULT_EFFECTS)})}catch(e){}`;
