import { CARD_SIZE, renderCard } from "@/server/share/card";
import { supabase } from "@/data/supabase";
import type { RosterEntry } from "@/domain/types";

export const runtime = "edge";
export const alt = "Courtside GM challenge";
export const size = CARD_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: { id: string } }) {
  if (!supabase) {
    return renderCard({ kind: "default" });
  }

  const { data } = await supabase
    .from("challenges")
    .select("creator_name, category, creator_roster, creator_series, creator_team_rating")
    .eq("id", params.id)
    .single();

  if (!data) {
    return renderCard({ kind: "default" });
  }

  const roster = data.creator_roster as (RosterEntry | null)[];
  const series = data.creator_series as { winner: string; userWins: number; cpuWins: number };
  const lineup = roster.filter(Boolean).map((e) => (e as RosterEntry).player.id);

  return renderCard({
    kind: "beat-my-lineup",
    creator: data.creator_name,
    won: series.winner === "user",
    score: `${series.userWins}-${series.cpuWins}`,
    rating: Number(data.creator_team_rating).toFixed(1),
    category: data.category,
    lineup,
  });
}
