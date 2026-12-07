import PlayerCard from "@/components/draft/PlayerCard";
import Icon from "@/components/ui/Icon";
import { chemistryBonuses, chemistryBoost } from "@/domain/draft/chemistry";
import type { GroupState } from "@/domain/pvp/groupDraft";
import { teamMoney, teamRoster, teamSeats } from "@/domain/pvp/tagTeam";
import { teamStrength } from "@/domain/simulation/simulation";

/**
 * Tag Team's finished rosters: one per team (yours first), each player with
 * what the team paid and who put in what.
 */
export default function TagTeamRosters({ state, me, champion }: { state: GroupState; me: number; champion: number }) {
  const teams = state.teams!;
  const name = (seat: number) => (seat === me ? "You" : state.seats[seat].name);
  const order = me >= 0 ? [teams[me], 1 - teams[me]] : [0, 1];
  /** "You $6 · Sam $4", or "free" for a leftover, for the player on `team`. */
  const chippedIn = (team: number, playerId: number) => {
    const h = state.history.find((x) => x.player.id === playerId && x.how !== "requeued");
    if (!h || h.how === "free") return "free (last open roster)";
    const parts = teamSeats(state, team)
      .map((seat) => ({ seat, b: h.bids.find((b) => b.seat === seat) }))
      .filter(({ b }) => b && !b.passed && b.amount > 0)
      .map(({ seat, b }) => `${name(seat)} $${b!.amount}`);
    return parts.length ? parts.join(" + ") : "$0 (tie list)";
  };
  return (
    <div className="grid gap-5 overflow-hidden sm:grid-cols-2">
      {order.map((team) => {
        const roster = teamRoster(state, team);
        const bonuses = chemistryBonuses(roster, state.category);
        const filled = roster.filter(Boolean);
        const base = filled.reduce((sum, e) => sum + e!.player.rating, 0) / Math.max(1, filled.length);
        const final = teamStrength(roster) + chemistryBoost(roster, state.category);
        const won = teams[champion] === team;
        return (
          <div key={team}>
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <p className="text-sm font-semibold uppercase tracking-wide text-neutral-400">
                Team {team + 1}
                {me >= 0 && teams[me] === team ? " (yours)" : ""}
                {won && <span className="text-lime-300"> · won</span>}
                <span className="text-neutral-500"> — {base.toFixed(1)}</span>
                {Math.abs(final - base) > 0.05 && (
                  <>
                    <span className="text-neutral-600">
                      {" "}
                      <Icon name="arrow_forward" />{" "}
                    </span>
                    <span className={final > base ? "text-emerald-400" : "text-red-400"}>{final.toFixed(1)}</span>
                  </>
                )}
              </p>
              <span className="shrink-0 font-mono text-xs text-neutral-500">${teamMoney(state, team)} left</span>
            </div>
            <p className="mb-2 text-2xs text-neutral-500">
              {teamSeats(state, team)
                .map((seat) => name(seat))
                .join(" & ")}
            </p>
            <div className="flex flex-col gap-1.5">
              {roster.map((entry, i) =>
                entry ? (
                  <div key={i}>
                    <PlayerCard
                      player={entry.player}
                      showRating
                      yourBid={entry.paid}
                      slotIndex={i}
                      chemistryBonus={bonuses[i] || undefined}
                      size="row"
                    />
                    <p className="mt-0.5 pl-2 text-2xs text-neutral-500">{chippedIn(team, entry.player.id)}</p>
                  </div>
                ) : null,
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
