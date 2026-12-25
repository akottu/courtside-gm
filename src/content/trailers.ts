import type { Trailer } from "@/domain/site/trailers";

/**
 * Every mode trailer posted to YouTube, oldest first. Add each one when it's scheduled: the home page's trailer
 * slot shows the newest whose `postedAt` has passed, so a trailer scheduled for tomorrow can be listed today.
 * Until the first one, the slot says trailers are coming. Add the Short's id and post time too: a "Watch the Short"
 * link appears under the trailer once the Short is public.
 *
 * {
 *   mode: "Standard", youtubeId: "dQw4w9WgXcQ", postedAt: "2026-12-25T16:00:00-05:00", href: "/play/new",
 *   shortId: "abcdEFGhijk", shortPostedAt: "2026-12-26T12:00:00-05:00",
 * },
 */
export const TRAILERS: readonly Trailer[] = [
  {
    mode: "Standard",
    youtubeId: "9ot1fGKmsU0",
    postedAt: "2026-12-25T15:00:00-05:00",
    href: "/play/cpu",
    shortId: "2Ioazc8Nuy4",
    shortPostedAt: "2026-12-25T21:00:00-05:00",
  },
  {
    mode: "Mystery",
    youtubeId: "68sKjfG1Lvg",
    postedAt: "2026-12-26T15:00:00-05:00",
    href: "/mystery",
    shortId: "1xopop_crnU",
    shortPostedAt: "2026-12-26T21:00:00-05:00",
  },
  {
    mode: "Blacktop",
    youtubeId: "w9mwsdZKMjQ",
    postedAt: "2026-12-27T15:00:00-05:00",
    href: "/blacktop",
    shortId: "kDdkmct0k90",
    shortPostedAt: "2026-12-27T21:00:00-05:00",
  },
  { mode: "Full GM", youtubeId: "UNV1uC5aqo0", postedAt: "2026-12-28T15:00:00-05:00", href: "/full-gm" },
];
