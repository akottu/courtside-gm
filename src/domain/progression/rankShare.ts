import { ordinal } from "@/domain/progression/ratingPay";

/** The site's address, for links shared outside it. */
export const SITE_URL = "https://www.courtsidegm.com";

/** "W 4-1" or "L 2-4", from the player's side (series results are saved winner-first, "4-1"). */
export function resultFromSide(seriesResult: string, won: boolean): string {
  const [hi, lo] = seriesResult.split("-");
  return won ? `W ${hi}-${lo}` : `L ${lo}-${hi}`;
}

export type RankBoard = "daily" | "weekly" | "modeWeek";

const BOARD_NAMES: Record<RankBoard, { now: string; past: string }> = {
  daily: { now: "today's Daily Draft", past: "yesterday's Daily Draft" },
  weekly: { now: "this week's Weekly Challenge", past: "last week's Weekly Challenge" },
  modeWeek: { now: "this week's Mode of the Week", past: "last week's Mode of the Week" },
};

/**
 * What a GM shares from a board card: their place, the board (and its theme or mode), the series and the team's
 * power, and a dare. "Ranked 4th on today's Daily Draft (Retired Jerseys) · W 4-2 · Power 92.6 on Courtside GM.
 * Can you beat it?" The link goes with it separately (the share sheet puts it after the text).
 */
export function rankShareText(o: {
  board: RankBoard;
  /** The theme or mode the board is on ("Retired Jerseys", "Second Price"). */
  label?: string | null;
  past: boolean;
  rank: number;
  /** The saved series result, winner first ("4-2"). */
  seriesResult: string;
  won: boolean;
  power: number;
}): string {
  const names = BOARD_NAMES[o.board];
  const where = `${o.past ? names.past : names.now}${o.label ? ` (${o.label})` : ""}`;
  const placed = `${o.past ? "Finished" : "Ranked"} ${ordinal(o.rank)}`;
  // A result or power that didn't load right is left out rather than shared as "W 4-undefined" or "NaN".
  const parts = [`${placed} on ${where}`];
  if (/^\d+-\d+$/.test(o.seriesResult)) parts.push(resultFromSide(o.seriesResult, o.won));
  if (Number.isFinite(o.power)) parts.push(`Power ${o.power.toFixed(1)}`);
  return `${parts.join(" · ")} on Courtside GM. Can you beat it?`;
}

/** A link to a page of the site, from a path ("/draft?daily=…"). */
export const siteLink = (path: string) => `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
