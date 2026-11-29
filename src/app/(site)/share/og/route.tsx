import { cardFromParams, renderCard } from "@/server/share/card";

export const runtime = "edge";

export async function GET(request: Request) {
  return renderCard(cardFromParams(new URL(request.url).searchParams));
}
