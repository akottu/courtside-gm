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

/** A mode's own trailer once it's public ("Mystery"), or null: the mode's rules link to it. */
export function modeTrailer(list: readonly Trailer[], mode: string, now: Date): Trailer | null {
  const name = mode.trim().toLowerCase();
  const t = list.find((x) => x.mode.toLowerCase() === name);
  if (!t || !t.youtubeId) return null;
  const at = Date.parse(t.postedAt);
  return Number.isFinite(at) && at <= now.getTime() ? t : null;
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
