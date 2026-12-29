import { renderArenaCard, siteFive, SITE_TEXT } from "@/app/_shared/shareCard";
import { currentDay } from "@/domain/progression/missions";

// The site's link preview (1200x630): the wordmark, the pitch, and a starting five of legends' jerseys on a half
// court under a spotlight (app/_shared/shareCard.tsx). ?d=YYYY-MM-DD draws that day's five (the home page links
// today's, so a shared link shows the five of the day it was shared); without it, today's.
// Node, not edge: the drawing engine plus the fonts went over Vercel's 1 MB edge-function limit (Hobby), which
// failed every deploy. Each day's image is drawn once and cached, so the CPU is small.
export const runtime = "nodejs";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request: Request) {
  const asked = new URL(request.url).searchParams.get("d");
  const dated = !!asked && DAY.test(asked);
  return renderArenaCard(
    SITE_TEXT,
    siteFive(dated ? asked : currentDay()),
    // A dated card never changes; today's turns over at midnight Eastern.
    dated ? "public, max-age=31536000, immutable" : "public, max-age=600, s-maxage=3600, stale-while-revalidate=86400",
  );
}
