import type { IconName } from "@/lib/iconPaths";

/** Name, icon and colour for every mode a game can be played in, solo runs and groups included. */
export const MODE_INFO: Record<string, { name: string; icon: IconName; color: string }> = {
  standard: { name: "Standard", icon: "star", color: "#f59e0b" },
  blacktop: { name: "Blacktop", icon: "sports_basketball", color: "#22d3ee" },
  "full-gm": { name: "Full GM", icon: "assignment", color: "#3b82f6" },
  deficit: { name: "Deficit", icon: "trending_down", color: "#22c55e" },
  mystery: { name: "Mystery", icon: "help", color: "#a855f7" },
  nomination: { name: "Nomination", icon: "my_location", color: "#f97316" },
  "sunk-cost": { name: "Sunk Cost", icon: "money_off", color: "#ec4899" },
  xfactor: { name: "X-Factor", icon: "star_shine", color: "#818cf8" },
  gauntlet: { name: "Gauntlet", icon: "local_fire_department", color: "#ef4444" },
  "playoff-run": { name: "Playoff Run", icon: "trophy", color: "#eab308" },
  career: { name: "Story Mode", icon: "trending_up", color: "#a3a3a3" },
  cut: { name: "The Cut", icon: "content_cut", color: "#2dd4bf" },
};

export const modeInfo = (id: string | null | undefined) => MODE_INFO[id ?? "standard"] ?? MODE_INFO.standard;
