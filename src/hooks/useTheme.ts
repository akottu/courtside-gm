"use client";

import { useCallback, useEffect, useState } from "react";
import { loadThemeChoice, loadThemePreview, saveThemeChoice, saveThemePreview } from "@/data/themeSetting";
import {
  DEFAULT_THEME_CHOICE,
  PREFERS_LIGHT,
  THEME_ATTR,
  lightAllowed,
  resolveTheme,
  type Theme,
  type ThemeChoice,
} from "@/domain/site/theme";

/** Tells every user of the hook on the page when the choice or the preview changes. */
const CHANGED = "cgm:theme-changed";

export interface ThemeState {
  /** What this browser picked (System until it picks). */
  choice: ThemeChoice;
  /** What it shows now. */
  theme: Theme;
  /** Whether light can show here (the preview is on, or light is open to everyone): the switch shows only then. */
  allowed: boolean;
  preview: boolean;
  setChoice: (choice: ThemeChoice) => void;
  setPreview: (on: boolean) => void;
}

/**
 * Light or dark (src/domain/site/theme) and the ways to change it: saved in this browser and put on <html data-theme>
 * at once. With System picked it follows the device as its setting changes (an event from the browser, not a timer).
 */
export function useTheme(): ThemeState {
  const [choice, setChoiceState] = useState<ThemeChoice>(DEFAULT_THEME_CHOICE);
  const [preview, setPreviewState] = useState(false);
  const [deviceLight, setDeviceLight] = useState(false);

  useEffect(() => {
    const read = () => {
      setChoiceState(loadThemeChoice());
      setPreviewState(loadThemePreview());
    };
    read();
    window.addEventListener(CHANGED, read);
    const media = window.matchMedia?.(PREFERS_LIGHT);
    const follow = () => setDeviceLight(!!media?.matches);
    follow();
    media?.addEventListener?.("change", follow);
    return () => {
      window.removeEventListener(CHANGED, read);
      media?.removeEventListener?.("change", follow);
    };
  }, []);

  const theme = resolveTheme(choice, deviceLight, preview);
  useEffect(() => {
    document.documentElement.setAttribute(THEME_ATTR, theme);
  }, [theme]);

  const setChoice = useCallback((next: ThemeChoice) => {
    saveThemeChoice(next);
    setChoiceState(next);
    window.dispatchEvent(new Event(CHANGED));
  }, []);
  const setPreview = useCallback((on: boolean) => {
    saveThemePreview(on);
    setPreviewState(on);
    window.dispatchEvent(new Event(CHANGED));
  }, []);

  return { choice, theme, allowed: lightAllowed(preview), preview, setChoice, setPreview };
}
