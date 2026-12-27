/**
 * The game modes' trailers on YouTube. The site shows the newest batch that is all up: a trailer and its Short go on
 * the site together, once the later of the two is public (the Short, at 9 PM Eastern). src/content/trailers.ts lists
 * them as they're scheduled.
 */
export type Trailer = {
  /** The mode, as players know it: "Standard", "Blacktop". */
  mode: string;
  /** The video's id: the part after `v=` (or after `youtu.be/`) in its link. */
  youtubeId: string;
  /** When it goes public, with its offset: "2026-12-25T16:00:00-05:00". */
  postedAt: string;
  /** Where to play the mode, if it has its own page. */
  href?: string;
  /** Its Short's video id, and when the Short goes public (it posts after the trailer). */
  shortId?: string;
  shortPostedAt?: string;
};

/**
 * When a trailer goes on the site: once it and its Short are both public, so the site moves to the next batch all at
 * once (the Short's 9 PM). NaN if a time can't be read.
 */
function onSiteAt(t: Trailer): number {
  const trailer = Date.parse(t.postedAt);
  if (!t.shortId || t.shortPostedAt === undefined) return trailer;
  return Math.max(trailer, Date.parse(t.shortPostedAt));
}

const onSite = (t: Trailer, now: Date) => {
  const at = onSiteAt(t);
  return Boolean(t.youtubeId) && Number.isFinite(at) && at <= now.getTime();
};

/** The newest trailer on the site by `now` (onSiteAt), or null before the first one. */
export function latestTrailer(list: readonly Trailer[], now: Date): Trailer | null {
  let best: Trailer | null = null;
  for (const t of list) {
    if (onSite(t, now) && (!best || onSiteAt(t) > onSiteAt(best))) best = t;
  }
  return best;
}

/** A mode's own trailer once it's on the site ("Mystery"), or null: the mode's rules link to it. */
export function modeTrailer(list: readonly Trailer[], mode: string, now: Date): Trailer | null {
  const name = mode.trim().toLowerCase();
  const t = list.find((x) => x.mode.toLowerCase() === name);
  return t && onSite(t, now) ? t : null;
}

/**
 * The player, privacy-enhanced (no cookies until it plays). No autoplay: the viewer presses YouTube's own play
 * button, so the play counts as a view on YouTube.
 */
export const trailerEmbed = (t: Trailer) =>
  `https://www.youtube-nocookie.com/embed/${encodeURIComponent(t.youtubeId)}?rel=0`;

/** The video on YouTube itself. */
export const trailerLink = (t: Trailer) => `https://www.youtube.com/watch?v=${encodeURIComponent(t.youtubeId)}`;

/** The trailer's Short on YouTube, once it's public; null before then or if it has none. */
export function shortLink(t: Trailer, now: Date): string | null {
  if (!t.shortId) return null;
  const at = t.shortPostedAt === undefined ? Date.parse(t.postedAt) : Date.parse(t.shortPostedAt);
  if (!Number.isFinite(at) || at > now.getTime()) return null;
  return `https://www.youtube.com/shorts/${encodeURIComponent(t.shortId)}`;
}
