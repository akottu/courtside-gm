/**
 * The game modes' trailers on YouTube. The home page shows the newest one that is already up
 * (src/content/trailers.ts lists them as they're posted).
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

/** The newest trailer posted by `now`, or null before the first one. */
export function latestTrailer(list: readonly Trailer[], now: Date): Trailer | null {
  let best: Trailer | null = null;
  for (const t of list) {
    const at = Date.parse(t.postedAt);
    if (!Number.isFinite(at) || at > now.getTime() || !t.youtubeId) continue;
    if (!best || at > Date.parse(best.postedAt)) best = t;
  }
  return best;
}

/** The video's thumbnail (YouTube's 480x360 one, letterboxed to 16:9 by the page). */
export const trailerThumb = (t: Trailer) => `https://i.ytimg.com/vi/${encodeURIComponent(t.youtubeId)}/hqdefault.jpg`;

/** The player, privacy-enhanced (no cookies until it plays), starting at once since it loads on a click. */
export const trailerEmbed = (t: Trailer) =>
  `https://www.youtube-nocookie.com/embed/${encodeURIComponent(t.youtubeId)}?autoplay=1&rel=0`;

/** The video on YouTube itself. */
export const trailerLink = (t: Trailer) => `https://www.youtube.com/watch?v=${encodeURIComponent(t.youtubeId)}`;

/** The trailer's Short on YouTube, once it's public; null before then or if it has none. */
export function shortLink(t: Trailer, now: Date): string | null {
  if (!t.shortId) return null;
  const at = t.shortPostedAt === undefined ? Date.parse(t.postedAt) : Date.parse(t.shortPostedAt);
  if (!Number.isFinite(at) || at > now.getTime()) return null;
  return `https://www.youtube.com/shorts/${encodeURIComponent(t.shortId)}`;
}
