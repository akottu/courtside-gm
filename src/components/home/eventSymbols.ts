import type { IconName } from "@/components/ui/iconPaths";

/**
 * The symbols of the daily, weekly and monthly events, on their home cards and
 * on a profile's Best Teams: Daily Draft's sun, the Weekly Challenge's star
 * badge, Mode of the Week's repeating calendar and Franchise of the Month's
 * castle.
 */
export const EVENT_ICONS = {
  daily: "sunny",
  weekly: "award_star",
  modeWeek: "event_repeat",
  franchise: "castle",
} as const satisfies Record<string, IconName>;
