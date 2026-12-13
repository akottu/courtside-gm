/**
 * The color families the locker's Colors are built on and grouped by: names, rings, and the banners' solids, fades
 * and blends. A module of its own so the cosmetics tables can all use it.
 */

/** The color families the locker's Colors tab is grouped by, in order: a row each, its solid first. */
export const COLOR_FAMILIES = [
  "red",
  "orange",
  "yellow",
  "green",
  "turquoise",
  "blue",
  "purple",
  "pink",
  "silver",
] as const;
export type ColorFamily = (typeof COLOR_FAMILIES)[number];

/** Each family's light, main and dark shade (the Colors banners are built on them too). */
export const FAMILY_SHADES: Record<ColorFamily, [light: string, main: string, dark: string]> = {
  red: ["#FCA5A5", "#DC2626", "#7F1D1D"],
  orange: ["#FDBA74", "#EA580C", "#7C2D12"],
  yellow: ["#FDE68A", "#EAB308", "#713F12"],
  green: ["#86EFAC", "#16A34A", "#14532D"],
  turquoise: ["#99F6E4", "#14B8A6", "#134E4A"],
  blue: ["#93C5FD", "#2563EB", "#1E3A8A"],
  purple: ["#C4B5FD", "#7C3AED", "#4C1D95"],
  pink: ["#F9A8D4", "#DB2777", "#831843"],
  silver: ["#F4F4F5", "#A1A1AA", "#52525B"],
};
