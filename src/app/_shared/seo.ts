import type { Metadata } from "next";
import { SITE_NAME } from "@/content/site";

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
    openGraph: { title: `${title} | ${SITE_NAME}`, description, url: path, siteName: SITE_NAME, type: "website" },
    twitter: { card: "summary_large_image", title: `${title} | ${SITE_NAME}`, description },
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
  };
}

/** For pages that are one person's game or account: shareable, but not for search results. */
const PRIVATE_PAGE: Metadata = { robots: { index: false, follow: true } };

/** A private page (see PRIVATE_PAGE) with its own title and description. */
export function privatePage(title: string, description: string): Metadata {
  return { ...PRIVATE_PAGE, title, description };
}
