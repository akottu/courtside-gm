import type { Metadata } from "next";
import { cardFromParams } from "@/server/share/card";
import SharePageClient from "./SharePageClient";

type Search = Record<string, string | string[] | undefined>;

function toParams(search: Search): URLSearchParams {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(search)) if (typeof v === "string") q.set(k, v);
  return q;
}

function titleFor(q: URLSearchParams): string {
  const card = cardFromParams(q);
  switch (card.kind) {
    case "result":
      return `${card.won ? "Won" : "Lost"} ${card.score} vs ${card.opponent} on Courtside GM`;
    case "challenge":
      return `#${card.rank} of ${card.of} in this week's Courtside GM challenge`;
    case "group-final":
      return card.place === 1
        ? `Won a ${card.size}-GM draft on Courtside GM`
        : `Finished ${card.place} of ${card.size} on Courtside GM`;
    default:
      return "Courtside GM";
  }
}

export async function generateMetadata({ searchParams }: { searchParams: Search }): Promise<Metadata> {
  const q = toParams(searchParams);
  const title = titleFor(q);
  const description = "A blind-bid NBA draft: $25, five legends, then a 7-game series. Think you can beat this lineup?";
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
