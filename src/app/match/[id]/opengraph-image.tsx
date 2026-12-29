import { CARD_SIZE, renderShareCard } from "@/app/_shared/shareCard";
import { matchCard } from "@/server/share/matchCards";

// Node, not edge: the card's drawing engine and fonts are over Vercel's 1 MB edge limit (see og/home).
export const runtime = "nodejs";
export const alt = "Courtside GM invite";
export const size = CARD_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: { id: string } }) {
  // An invite becomes a final score, so a preview is good for a few minutes.
  return renderShareCard(await matchCard(params.id), "public, max-age=60, s-maxage=300");
}
