import type { Metadata } from "next";
import { cardFromParams, shareDescription, shareTitle } from "@/domain/site/shareCards";
import { PREVIEW_TITLE } from "@/app/_shared/seo";
import SharePageClient from "./SharePageClient";

type Search = Record<string, string | string[] | undefined>;

function toParams(search: Search): URLSearchParams {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(search)) if (typeof v === "string") q.set(k, v);
  return q;
}

export async function generateMetadata({ searchParams }: { searchParams: Search }): Promise<Metadata> {
  const q = toParams(searchParams);
  const card = cardFromParams(q);
  // Nothing to show: the site's own title, the same as the home page's.
  const title = card.kind === "default" ? PREVIEW_TITLE : shareTitle(card);
  const description = shareDescription(card);
  const image = `/share/og?${q.toString()}`;
  return {
    // Each title already names the site; the root template would add " | Courtside GM" again.
    title: { absolute: title },
    description,
    openGraph: { title, description, images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
    // One player's shared result: made for link previews, not search results.
    robots: { index: false, follow: true },
  };
}

/** Server component that passes search params to the client-rendered share page. */
export default function SharePage({ searchParams }: { searchParams: Search }) {
  const q = toParams(searchParams);
  return <SharePageClient params={Object.fromEntries(q.entries())} />;
}
