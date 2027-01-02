import RosterSlot from "@/components/draft/RosterSlot";
import SeatCourt from "@/components/draft/SeatCourt";
import { ROSTER_POSITIONS, ROSTER_SIZE } from "@/domain/types";
import type { GroupState } from "@/domain/pvp/groupDraft";
import { teamMoney, teamRoster, teamSeats } from "@/domain/pvp/tagTeam";

/**
 * One Tag Team side, as a 1v1 shows a side: its GMs and what each has left,
 * the team's money, and the one roster they share.
 */
export default function TeamRosterPanel({
  state,
  team,
  me,
  category,
}: {
  state: GroupState;
  team: number;
  me: number;
  category: string;
}) {
  const yours = me >= 0 && state.teams?.[me] === team;
  const roster = teamRoster(state, team);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-ink-muted">{yours ? "Your team" : "Their team"}</h2>
        <span className="font-money text-xs text-ink-faint">${teamMoney(state, team)} left</span>
      </div>
      <ul className="flex flex-wrap gap-1.5" aria-label={`${yours ? "Your" : "Their"} team's GMs`}>
        {teamSeats(state, team).map((seat) => (
          <li
            key={seat}
            className={`rounded-full border px-2.5 py-0.5 text-2xs ${
              seat === me ? "border-accent-line/50 text-accent-pale" : "border-line text-ink-body"
            }`}
          >
            {seat === me ? "You" : state.seats[seat].name}{" "}
            <span className="font-money text-accent">${state.seats[seat].budget}</span>
          </li>
        ))}
      </ul>
      {/* The roster they share, standing on a court as cards (as every 1v1 shows a roster: SeatCourt). */}
      <SeatCourt
        court={undefined}
        labels={roster.slice(0, ROSTER_SIZE).map((_, i) => ROSTER_POSITIONS[i])}
        seats={roster.slice(0, ROSTER_SIZE).map((entry, i) => (
          <RosterSlot key={i} entry={entry} index={i} category={category} look="card" />
        ))}
        bench={
          roster.length > ROSTER_SIZE
            ? roster
                .slice(ROSTER_SIZE)
                .map((entry, i) => <RosterSlot key={i} entry={entry} index={ROSTER_SIZE + i} category={category} />)
            : undefined
        }
      />
    </div>
  );
}
