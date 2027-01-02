"use client";

import { useTheme } from "@/hooks/useTheme";
import { THEME_CHOICES, THEME_LABELS } from "@/domain/site/theme";
import DeviceSetting from "./DeviceSetting";

const NOTES = {
  system: "Follows your device's setting.",
  light: "Always light.",
  dark: "Always dark.",
} as const;

/**
 * Light or dark: System (the default, following the device), Light or Dark. Kept by this browser. Shown only where
 * light is allowed: with the preview on, until the owner opens light to everyone (src/domain/site/theme).
 */
export default function ThemeSetting() {
  const { choice, setChoice, allowed } = useTheme();
  if (!allowed) return null;
  return (
    <DeviceSetting
      id="theme-h"
      title="Light or dark"
      note={`${NOTES[choice]} On this device.`}
      choices={THEME_CHOICES}
      labels={THEME_LABELS}
      value={choice}
      onChange={setChoice}
    />
  );
}
