import Link from "next/link";
import { FRANCHISE_PINK } from "@/components/franchise/franchiseColors";
import Icon from "@/components/ui/Icon";
import { franchisePlayer, monthLabel, rosterScore } from "@/domain/modes/franchise";
import { coachById, coachView } from "@/domain/modes/franchiseCoach";
import {
  franchiseLineupSeats,
  type FranchiseMonthResult,
  type FranchiseMonthTeam,
} from "@/domain/progression/bestLineups";
import type { Player } from "@/domain/types";
import { usePoolData } from "@/hooks/usePoolData";
import LineupCourt from "./LineupCourt";
import LineupHeader from "./LineupHeader";

/**
 * A GM's best Franchise of the Month team on their court: the 13 seated as in
 * the league, the head coach at the head of the bench. Its players come from the
 * pool data, loaded when this slide is first shown.
 */
export default function FranchiseBestSlide({
  court,
  initials,
  team,
  result,
}: {
  court: string | undefined;
  initials: string;
  team: FranchiseMonthTeam;
  result: FranchiseMonthResult | null;
}) {
  const { ready, failed } = usePoolData();
  const coach = coachById(team.coach?.id);
  const seats = ready ? franchiseLineupSeats(team, franchisePlayer) : [];
  const players: Player[] = seats.map((s) => s.player);
  const score = result ? result.score : ready ? rosterScore(players, team.month, coach) : null;
  return (
    <div className="flex flex-col gap-3">
      <LineupHeader
        icon="castle"
        color={FRANCHISE_PINK}
        label="Franchise of the Month"
        sub={`${monthLabel(team.month)} · ${result ? `#${result.rank} of ${result.teams}` : "this month so far"}`}
        rating={score}
        result={null}
        link={
          <Link href="/franchise" className="text-xs font-semibold text-brand-400 hover:text-brand-300">
            View the league <Icon name="arrow_forward" />
          </Link>
        }
      />
      {failed ? (
        <p className="text-sm text-neutral-400">The players didn&rsquo;t load. Reload the page to try again.</p>
      ) : !ready ? (
        <div className="aspect-[50/47] animate-pulse rounded-2xl bg-neutral-900/60" aria-label="Loading the team" />
      ) : (
        <LineupCourt
          court={court}
          initials={initials}
          seats={seats}
          coach={coach ? coachView(coach, team.coach?.paid) : null}
        />
      )}
    </div>
  );
}
