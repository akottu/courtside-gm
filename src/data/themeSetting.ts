import { THEME_KEY, THEME_PREVIEW_KEY, parseThemeChoice, type ThemeChoice } from "@/domain/site/theme";

/** This browser's light/dark choice (src/domain/site/theme): System when none is saved or storage is off. */
export function loadThemeChoice(): ThemeChoice {
  try {
    return parseThemeChoice(localStorage.getItem(THEME_KEY));
  } catch {
    // Storage blocked (a private window): the default, which needs nothing saved.
    return parseThemeChoice(null);
  }
}

/** Saves the choice; false if the browser wouldn't keep it (it still applies to this page). */
export function saveThemeChoice(choice: ThemeChoice): boolean {
  try {
    localStorage.setItem(THEME_KEY, choice);
    return true;
  } catch {
    return false;
  }
}

/** Whether this browser has the light preview on (the kit page turns it on until light opens to everyone). */
export function loadThemePreview(): boolean {
  try {
    return localStorage.getItem(THEME_PREVIEW_KEY) === "1";
  } catch {
    // Storage blocked: no preview, so dark.
    return false;
  }
}

/** Turns the light preview on or off in this browser; false if the browser wouldn't keep it. */
export function saveThemePreview(on: boolean): boolean {
  try {
    if (on) localStorage.setItem(THEME_PREVIEW_KEY, "1");
    else localStorage.removeItem(THEME_PREVIEW_KEY);
    return true;
  } catch {
    return false;
  }
}
