import type { JerseyKit, KitPattern } from "./jerseyKits";

/** The kit shapes the legend research files share (legendKits, legendKitsEast, legendKitsWest). */
export interface EraKits {
  home?: JerseyKit;
  away?: JerseyKit;
  alt?: JerseyKit;
  /** The era's City jersey, worn by every season of it that has no City of its own (an era before 2017-18: designed). */
  city?: JerseyKit;
  /** Today's City jersey (2025-26): the Teams tab's tier IV. A legend's season wears its own (legendKits LEGEND_CITY). */
  teamsCity?: JerseyKit;
  /** Where an era's kits changed within it (a team with one era for its whole history): the kits for these seasons
   *  (end years), over the era's own. The era's own are its latest, which the Teams tab wears. */
  seasons?: { from?: number; to?: number; kits: Omit<EraKits, "seasons"> }[];
}

/** A kit: body, trim, inner, word and its color and outline, number and outline, pattern and accent. */
export const k = (
  body: string,
  trim: string,
  inner: string,
  word: string,
  wordColor: string,
  wordOutline: string,
  num: string,
  numOutline: string,
  pattern: KitPattern = "none",
  accent?: string,
): JerseyKit => ({
  body,
  trim,
  inner,
  pattern,
  ...(accent ? { accent } : {}),
  word,
  wordColor,
  wordOutline,
  num,
  numOutline,
});

export const W = "#FFFFFF";
export const K = "#111111";
export const SILVER = "#A7A9AC";
