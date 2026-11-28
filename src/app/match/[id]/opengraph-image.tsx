import { CARD_SIZE, renderCard } from "@/server/share/card";
import { matchCard } from "@/server/share/matchCards";

export const runtime = "edge";
export const alt = "Courtside GM invite";
export const size = CARD_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: { id: string } }) {
  return renderCard(await matchCard(params.id));
}
