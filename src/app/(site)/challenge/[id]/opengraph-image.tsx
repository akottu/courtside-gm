import { CARD_SIZE, renderShareCard } from "@/app/_shared/shareCard";
import { supabase } from "@/data/supabase";
import type { RosterEntry } from "@/domain/types";

// Node, not edge: the card's drawing engine and fonts are over Vercel's 1 MB edge limit (see og/home).
export const runtime = "nodejs";
export const alt = "Courtside GM challenge";
export const size = CARD_SIZE;
export const contentType = "image/png";
const SHORT = "public, max-age=60, s-maxage=300";

export default async function Image({ params }: { params: { id: string } }) {
  if (!supabase) {
    return renderShareCard({ kind: "default" }, SHORT);
  }

  const { data } = await supabase
    .from("challenges")
    .select("creator_name, category, creator_roster, creator_series, creator_team_rating")
    .eq("id", params.id)
    .single();

  if (!data) {
    return renderShareCard({ kind: "default" }, SHORT);
  }

  const roster = data.creator_roster as (RosterEntry | null)[];
  const series = data.creator_series as { winner: string; userWins: number; cpuWins: number };
  const lineup = roster.filter(Boolean).map((e) => (e as RosterEntry).player.id);

  // A challenge's lineup and result never change once it's made.
  return renderShareCard(
    {
      kind: "beat-my-lineup",
      creator: data.creator_name,
      won: series.winner === "user",
      score: `${series.userWins}-${series.cpuWins}`,
      rating: Number(data.creator_team_rating).toFixed(1),
      category: data.category,
      lineup,
    },
    "public, max-age=3600, s-maxage=86400",
  );
}
