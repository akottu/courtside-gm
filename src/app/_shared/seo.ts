import type { Metadata } from "next";
import { SITE_NAME } from "@/content/site";
import { STARTING_BUDGET, ROSTER_SIZE } from "@/domain/types";
import { SERIES_GAMES } from "@/domain/simulation/simulation";

/**
 * Real gameplay screenshots (public/screenshots, taken by scripts/share/capture-screenshots.mjs): the
 * site's link preview and the structured data's screenshots, so link previews, search engines and AI
 * answers show the actual game. 1200x630, the size link previews expect.
 */
export const SCREENSHOTS = [
  { url: "/screenshots/draft.png", width: 1200, height: 630, alt: `${SITE_NAME}: bidding $7 on a player in a draft` },
  { url: "/screenshots/result.png", width: 1200, height: 630, alt: `${SITE_NAME}: a best-of-7 series won 4-2` },
];

/**
 * The link preview: the site's card (app/og/home), a starting five of legends' jerseys on a court. A page that sets
 * its own openGraph replaces the parent's whole object, images included, so every page names it again or links
 * from that page show a blank globe. The home page links the dated card (previewFor), so a link shows that day's five.
 */
export const PREVIEW = [
  { url: "/og/home", width: 1200, height: 630, alt: `${SITE_NAME}: draft NBA legends, win the series` },
];
export const previewFor = (day: string) => [{ ...PREVIEW[0], url: `/og/home?d=${day}` }];

/** What a shared link to the site says under the card: plain words, not search keywords. */
export const PREVIEW_TITLE = `${SITE_NAME}: draft NBA legends, win the series`;
export const PREVIEW_DESCRIPTION = `Bid on legends with $${STARTING_BUDGET}, build a ${ROSTER_SIZE}-man lineup and play a best-of-${SERIES_GAMES}. Free in your browser, about five minutes a draft.`;

/**
 * A page's metadata: its own title, description, canonical URL and link
 * preview text. Every indexable page sets its own canonical (the root layout
 * doesn't set one, or every page would point search engines at the home page).
 */
export function pageMeta({
  path,
  title,
  description,
  noindex = false,
}: {
  path: string;
  title: string;
  description: string;
  noindex?: boolean;
}): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title: `${title} | ${SITE_NAME}`,
      description,
      url: path,
      siteName: SITE_NAME,
      type: "website",
      images: PREVIEW,
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | ${SITE_NAME}`,
      description,
      images: [PREVIEW[0].url],
    },
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
  };
}

/** For pages that are one person's game or account: shareable, but not for search results. */
const PRIVATE_PAGE: Metadata = { robots: { index: false, follow: true } };

/** A private page (see PRIVATE_PAGE) with its own title and description. */
export function privatePage(title: string, description: string): Metadata {
  return { ...PRIVATE_PAGE, title, description };
}
