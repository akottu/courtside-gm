import Eyebrow from "@/components/kit/Eyebrow";
import type { RoundBid } from "@/hooks/groupClient";
import { groupBidders, type GroupState } from "@/domain/pvp/groupDraft";
import { teamMoney, teamSeats } from "@/domain/pvp/tagTeam";

/**
 * Tag Team: what your team has put in on the player up so far. Your team's bid
 * is these added together; the other team's stay hidden until he's decided.
 */
export default function TeamBidPanel({
  state,
  me,
  bids,
  coveredByCpu,
}: {
  state: GroupState;
  me: number;
  /** The bids in on the player up that you can see: yours and your teammates'. */
  bids: RoundBid[];
  /** Seats the CPU is bidding for this player (a GM who went quiet); their bid goes in when he's decided. */
  coveredByCpu: (seat: number) => boolean;
}) {
  const team = state.teams![me];
  const bidding = groupBidders(state);
  const seats = teamSeats(state, team);
  const bidOf = (seat: number) => bids.find((b) => b.userId === state.seats[seat].userId);
  const total = seats.reduce((sum, seat) => {
    const b = bidOf(seat);
    return sum + (b && !b.passed ? b.amount : 0);
  }, 0);
  const waiting = seats.some((seat) => bidding.includes(seat) && state.seats[seat].budget > 0 && !bidOf(seat));
  return (
    <section
      aria-label="Your team's bid"
      className="w-full rounded-xl border border-accent-line/30 bg-accent-fill/5 px-3 py-2.5 text-left"
    >
      <Eyebrow size="xs" className="text-accent-soft">
        Team {team + 1}&rsquo;s bid
      </Eyebrow>
      <ul className="mt-1 flex flex-col gap-0.5 text-xs">
        {seats.map((seat) => {
          const b = bidOf(seat);
          const s = state.seats[seat];
          const status = !bidding.includes(seat)
            ? "full"
            : s.budget <= 0
              ? "$0 left"
              : b
                ? b.passed
                  ? "pass"
                  : `$${b.amount}`
                : coveredByCpu(seat)
                  ? "CPU bids for them"
                  : "thinking…";
          return (
            <li key={seat} className="flex justify-between gap-2">
              <span className="min-w-0 truncate text-ink-body">
                {seat === me ? "You" : s.name} <span className="text-ink-dim">(${s.budget} left)</span>
              </span>
              <span className={`shrink-0 font-money ${b && !b.passed ? "text-ink" : "text-ink-faint"}`}>{status}</span>
            </li>
          );
        })}
      </ul>
      <p className="mt-1 flex justify-between border-t border-line pt-1 text-sm font-bold text-ink">
        <span>{waiting ? "Team bid so far" : "Team bid"}</span>
        <span className="font-money">${total}</span>
      </p>
      <p className="mt-1 text-2xs text-ink-faint">
        Your bids add up to the team&rsquo;s. The higher team total wins him, and each of you pays only your own part.
        Team {2 - team} has ${teamMoney(state, 1 - team)} left; their bids show once he&rsquo;s decided.
      </p>
    </section>
  );
}
