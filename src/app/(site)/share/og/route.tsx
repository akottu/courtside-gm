import { renderShareCard } from "@/app/_shared/shareCard";
import { cardFromParams } from "@/domain/site/shareCards";

// Node, not edge: the card's drawing engine and fonts are over Vercel's 1 MB edge limit (see og/home).
export const runtime = "nodejs";

export async function GET(request: Request) {
  // Everything on the card is in the link, so the same link always draws the same card.
  return renderShareCard(cardFromParams(new URL(request.url).searchParams), "public, max-age=31536000, immutable");
}
