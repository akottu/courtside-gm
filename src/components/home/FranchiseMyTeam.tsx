import FranchiseRoster from "@/components/franchise/FranchiseRoster";
import { franchisePlayer } from "@/domain/modes/franchise";
import type { FranchiseMonthTeam } from "@/domain/progression/bestLineups";
import type { Player } from "@/domain/types";
import { usePoolData } from "@/hooks/usePoolData";
import { useAuth } from "@/hooks/AuthContext";
import { parseStyle, wornCourt } from "@/domain/progression/cosmetics";

/**
 * The home card's "Your team": a GM's starting five in one Franchise month, as
 * the league seats them, on their court, as tall as the standings beside it.
 * `team`: their team that month (null: they had none, shown as an empty court;
 * undefined: still loading).
 */
export default function FranchiseMyTeam({
  month,
  team,
}: {
  month: string;
  team: FranchiseMonthTeam | null | undefined;
}) {
  const { ready, failed } = usePoolData();
  const { avatarUrl } = useAuth();
  if (team === undefined || (!ready && !failed))
    return (
      <div className="flex flex-col gap-1.5 md:self-start" aria-label="Loading your team">
        <div className="aspect-[5/6] animate-pulse rounded-2xl bg-neutral-900/70 md:aspect-auto md:h-[316px]" />
      </div>
    );
  if (failed)
    return <p className="text-xs text-neutral-600 md:self-start">Your team didn&rsquo;t load. Reload to try again.</p>;
  // No team: the same court with every spot open, so the card keeps its height (the card's hint says why).
  const players =
    !team || team.roster.length === 0
      ? []
      : team.roster.map((l) => franchisePlayer(l.player_id, l.season)).filter((p): p is Player => p !== null);
  return (
    <div className="min-w-0 md:self-start">
      <FranchiseRoster
        players={players}
        paid={team ? team.roster.map((l) => ({ id: l.player_id, paid: l.paid ?? 0 })) : []}
        month={month}
        court={wornCourt(parseStyle(avatarUrl))}
        startersOnly
      />
    </div>
  );
}
