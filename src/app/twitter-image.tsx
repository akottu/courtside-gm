import { CARD_SIZE, randomTrio, renderCard } from "@/server/share/card";

export const runtime = "edge";
// A fresh trio of legends on every request, rather than one image baked at build time.
export const dynamic = "force-dynamic";
export const alt = "Courtside GM: $25, five legends, outbid your friends";
export const size = CARD_SIZE;
export const contentType = "image/png";

export default function Image() {
  return renderCard({ kind: "default", trio: randomTrio() });
}
