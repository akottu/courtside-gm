import type { IconName } from "@/components/ui/iconPaths";

/**
 * The symbols of the daily, weekly and monthly events, on their home cards and
 * on a profile's Best Teams: Daily Draft's sun, the Weekly Challenge's star
 * badge, Weekly Mode's repeating calendar and The Franchise's
 * castle.
 */
export const EVENT_ICONS = {
  daily: "sunny",
  weekly: "award_star",
  modeWeek: "event_repeat",
  franchise: "castle",
} as const satisfies Record<string, IconName>;
