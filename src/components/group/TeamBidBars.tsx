import Eyebrow from "@/components/kit/Eyebrow";
import type { GroupHistoryEntry, GroupState } from "@/domain/pvp/groupDraft";
import { teamSeats } from "@/domain/pvp/tagTeam";

/** Each GM's colour in their team's bar: first GM, second, and so on. */
const SEGMENTS = ["bg-accent-fill-bright", "bg-sky-400", "bg-success-fill-bright", "bg-fuchsia-400"];

/**
 * Tag Team's bids on one player: a bar per team, as long as its total and
 * split into what each GM put in, the winning team marked. Yours first.
 */
export default function TeamBidBars({
  entry,
  state,
  me,
  name,
}: {
  entry: GroupHistoryEntry;
  state: GroupState;
  me: number;
  name: (seat: number) => string;
}) {
  const teams = state.teams!;
  const bidOf = (seat: number) => {
    const b = entry.bids.find((x) => x.seat === seat);
    return b && !b.passed ? b.amount : 0;
  };
  const totals = [0, 1].map((t) => teamSeats(state, t).reduce((s, seat) => s + bidOf(seat), 0));
  const top = Math.max(1, ...totals);
  const order = me >= 0 ? [teams[me], 1 - teams[me]] : [0, 1];
  const winner = entry.winner === null || entry.how === "free" ? null : teams[entry.winner];
  return (
    <div className="flex w-full flex-col gap-2.5">
      {order.map((team) => {
        const won = winner === team;
        const seats = teamSeats(state, team);
        return (
          <div
            key={team}
            className={`rounded-xl px-3 py-2 text-left ${won ? "bg-accent-fill/10 ring-1 ring-accent-line-bright" : "bg-panel-deep/40"}`}
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className={`text-xs font-bold ${won ? "text-accent-pale" : "text-ink-body"}`}>
                {me >= 0 && teams[me] === team ? "Your team" : `Team ${team + 1}`}
                {won && (
                  <Eyebrow as="span" size="xs" className="ml-1.5 text-accent-soft">
                    wins
                  </Eyebrow>
                )}
              </span>
              <span className={`font-money text-sm font-bold ${won ? "text-accent-pale" : "text-ink-soft"}`}>
                ${totals[team]}
              </span>
            </div>
            <div
              className="mt-1 flex h-3 overflow-hidden rounded-full bg-panel-raised"
              style={{ width: `${Math.max(6, (totals[team] / top) * 100)}%` }}
              aria-hidden
            >
              {seats.map((seat, i) =>
                bidOf(seat) > 0 ? (
                  <span
                    key={seat}
                    className={`h-full ${SEGMENTS[i % SEGMENTS.length]} border-r border-neutral-950 last:border-r-0`}
                    style={{ width: `${(bidOf(seat) / Math.max(1, totals[team])) * 100}%` }}
                  />
                ) : null,
              )}
            </div>
            <p className="mt-1 flex flex-wrap gap-x-3 text-2xs text-ink-muted">
              {seats.map((seat, i) => {
                const b = entry.bids.find((x) => x.seat === seat);
                return (
                  <span key={seat} className="inline-flex items-center gap-1">
                    <span
                      className={`inline-block h-2 w-2 rounded-full ${SEGMENTS[i % SEGMENTS.length]}`}
                      aria-hidden
                    />
                    {name(seat)} {!b ? "full" : b.timedOut ? "out of time" : b.passed ? "pass" : `$${b.amount}`}
                  </span>
                );
              })}
            </p>
          </div>
        );
      })}
    </div>
  );
}
