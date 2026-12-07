import RosterSlot from "@/components/draft/RosterSlot";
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
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-neutral-400">{yours ? "Your team" : "Their team"}</h2>
        <span className="font-mono text-xs text-neutral-500">${teamMoney(state, team)} left</span>
      </div>
      <ul className="flex flex-wrap gap-1.5" aria-label={`${yours ? "Your" : "Their"} team's GMs`}>
        {teamSeats(state, team).map((seat) => (
          <li
            key={seat}
            className={`rounded-full border px-2.5 py-0.5 text-2xs ${
              seat === me ? "border-brand-500/50 text-brand-200" : "border-neutral-800 text-neutral-300"
            }`}
          >
            {seat === me ? "You" : state.seats[seat].name}{" "}
            <span className="font-mono text-brand-400">${state.seats[seat].budget}</span>
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-2">
        {teamRoster(state, team).map((entry, i) => (
          <RosterSlot key={i} entry={entry} index={i} category={category} />
        ))}
      </div>
    </div>
  );
}
