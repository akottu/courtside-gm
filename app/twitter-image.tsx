import { CARD_SIZE, renderCard } from "@/lib/share/card";

export const runtime = "edge";
export const alt = "Courtside GM: $25, five legends, outbid your friends";
export const size = CARD_SIZE;
export const contentType = "image/png";

export default function Image() {
  return renderCard({ kind: "default" });
}
