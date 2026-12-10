import type { Metadata } from "next";
import { SITE_NAME } from "@/content/site";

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
 * The link preview: the draft screenshot. A page that sets its own openGraph
 * replaces the parent's whole object, images included, so every page names it
 * again or links from that page show a blank globe.
 */
export const PREVIEW = [SCREENSHOTS[0]];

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
