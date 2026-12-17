import FranchiseRoster from "@/components/franchise/FranchiseRoster";
import { franchisePlayer, monthName } from "@/domain/modes/franchise";
import { coachById, coachView } from "@/domain/modes/franchiseCoach";
import type { FranchiseMonthTeam } from "@/domain/progression/bestLineups";
import type { Player } from "@/domain/types";
import { usePoolData } from "@/hooks/usePoolData";

/** The rows shown: the five starters and the coach. */
const ROWS = 6;

/**
 * The home card's "Your team": a GM's starting five in one Franchise month, as
 * the league seats them, with the head coach above them. `team`: their
 * team that month (null: they had none; undefined: still loading).
 */
export default function FranchiseMyTeam({
  month,
  team,
  current,
}: {
  month: string;
  team: FranchiseMonthTeam | null | undefined;
  /** This month (still being built) rather than a finished one. */
  current: boolean;
}) {
  const { ready, failed } = usePoolData();
  if (team === undefined || (!ready && !failed))
    return (
      <div className="flex flex-col gap-1.5 md:self-start" aria-label="Loading your team">
        {Array.from({ length: ROWS }, (_, i) => (
          <div key={i} className="h-[52px] animate-pulse rounded-xl bg-neutral-900/70" />
        ))}
      </div>
    );
  if (failed)
    return <p className="text-xs text-neutral-600 md:self-start">Your team didn&rsquo;t load. Reload to try again.</p>;
  if (!team || (team.roster.length === 0 && !team.coach))
    return (
      <p className="rounded-xl border border-neutral-800 bg-neutral-900/40 px-4 py-5 text-center text-xs text-neutral-500 md:self-start">
        {current
          ? "No team yet this month. Claim a player off the board to start one."
          : `You didn't have a team in ${monthName(month)}.`}
      </p>
    );
  const players = team.roster.map((l) => franchisePlayer(l.player_id, l.season)).filter((p): p is Player => p !== null);
  const coach = coachById(team.coach?.id);
  return (
    <div className="min-w-0 md:self-start">
      <FranchiseRoster
        players={players}
        paid={team.roster.map((l) => ({ id: l.player_id, paid: l.paid ?? 0 }))}
        coach={coach ? coachView(coach, team.coach?.paid, players) : null}
        coachEmpty={current ? undefined : "No head coach"}
        month={month}
        startersOnly
      />
    </div>
  );
}
