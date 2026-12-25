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
  {
    mode: "Full GM",
    youtubeId: "UNV1uC5aqo0",
    postedAt: "2026-12-28T15:00:00-05:00",
    href: "/full-gm",
    shortId: "QbJ2yKcsZVQ",
    shortPostedAt: "2026-12-28T21:00:00-05:00",
  },
  // Daily Draft's page changes every day (/draft?daily=<date>): the home page's Daily Draft card is right there.
  {
    mode: "Daily Draft",
    youtubeId: "jgsK0CB-VG0",
    postedAt: "2026-12-29T15:00:00-05:00",
    shortId: "weksrjciypg",
    shortPostedAt: "2026-12-29T21:00:00-05:00",
  },
  {
    mode: "Deficit",
    youtubeId: "2Fg6mUhTJ-s",
    postedAt: "2026-12-30T15:00:00-05:00",
    href: "/deficit",
    shortId: "fsNvO4Z5n44",
    shortPostedAt: "2026-12-30T21:00:00-05:00",
  },
  {
    mode: "X-Factor",
    youtubeId: "ZkK_4_LCTjQ",
    postedAt: "2026-12-31T15:00:00-05:00",
    href: "/x-factor",
    shortId: "DKs0EKlxlMQ",
    shortPostedAt: "2026-12-31T21:00:00-05:00",
  },
  {
    mode: "Gauntlet",
    youtubeId: "IjJdrnbJa40",
    postedAt: "2027-01-01T15:00:00-05:00",
    href: "/gauntlet",
    shortId: "x0sVhfiZkEU",
    shortPostedAt: "2027-01-01T21:00:00-05:00",
  },
  {
    mode: "Nomination",
    youtubeId: "aKPxCYzNu0k",
    postedAt: "2027-01-02T15:00:00-05:00",
    href: "/nomination",
    shortId: "KNGSHEyBaxM",
    shortPostedAt: "2027-01-02T21:00:00-05:00",
  },
  {
    mode: "Sunk Cost",
    youtubeId: "xeqhl4zoiiw",
    postedAt: "2027-01-03T15:00:00-05:00",
    href: "/sunk-cost",
    shortId: "-zizKXjPeZU",
    shortPostedAt: "2027-01-03T21:00:00-05:00",
  },
  {
    mode: "Bidding War",
    youtubeId: "QNXX9QVFNZ0",
    postedAt: "2027-01-04T15:00:00-05:00",
    href: "/bidding-war",
    shortId: "aruDDpT3UaY",
    shortPostedAt: "2027-01-04T21:00:00-05:00",
  },
  {
    mode: "Weekly Challenge",
    youtubeId: "DJDcI3F_aPc",
    postedAt: "2027-01-05T15:00:00-05:00",
    shortId: "qWItdlBsOTU",
    shortPostedAt: "2027-01-05T21:00:00-05:00",
  },
  {
    mode: "Package Deal",
    youtubeId: "zyyXQPWSeac",
    postedAt: "2027-01-06T15:00:00-05:00",
    href: "/package-deal",
    shortId: "6iVLEykSWFo",
    shortPostedAt: "2027-01-06T21:00:00-05:00",
  },
  {
    mode: "Franchise of the Month",
    youtubeId: "XIqGotMYMzo",
    postedAt: "2027-01-07T15:00:00-05:00",
    href: "/franchise",
    shortId: "wB_F7ebq7Tk",
    shortPostedAt: "2027-01-07T21:00:00-05:00",
  },
  {
    mode: "Snake Draft",
    youtubeId: "dkN83Mrgk-0",
    postedAt: "2027-01-08T15:00:00-05:00",
    href: "/snake-draft",
    shortId: "kVf7_WX0awQ",
    shortPostedAt: "2027-01-08T21:00:00-05:00",
  },
  {
    mode: "Second Price",
    youtubeId: "wBg1M2aTiqI",
    postedAt: "2027-01-09T15:00:00-05:00",
    href: "/second-price",
    shortId: "Ak2JcGYgco4",
    shortPostedAt: "2027-01-09T21:00:00-05:00",
  },
];
