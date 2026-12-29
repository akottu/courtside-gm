import { IconText } from "@/components/ui/Icon";
import TierRating from "@/components/ui/TierRating";
import { groupBidders, type GroupState } from "@/domain/pvp/groupDraft";
import { owesMove, type GroupMatchRow, type GroupMemberRow } from "@/hooks/groupClient";
import { surname } from "@/domain/players/names";

/**
 * The other GMs in a group draft: each one's money, how full their roster is,
 * who they've got, and whether they've bid on the player up yet.
 */
export default function GroupFieldPanel({
  match,
  state,
  members,
  me,
}: {
  match: GroupMatchRow;
  state: GroupState;
  members: GroupMemberRow[];
  me: number;
}) {
  const bidders = groupBidders(state);
  const median = state.rule === "median";
  return (
    <div className="flex flex-col gap-2">
      {state.seats.map((seat, i) => {
        if (i === me) return null;
        const m = members.find((x) => x.user_id === seat.userId);
        const players = seat.roster.filter(Boolean);
        const status = !bidders.includes(i)
          ? "full"
          : m?.cpu
            ? "CPU playing"
            : seat.budget <= 0
              ? median
                ? "out of money"
                : "$0 auto"
              : m && owesMove(match, m)
                ? "thinking…"
                : "✓ in";
        return (
          <div key={seat.userId} className="rounded-xl border border-neutral-800 bg-neutral-900/60 px-3 py-2">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-sm font-semibold text-white">{seat.name}</span>
              <span
                className={`shrink-0 text-2xs font-semibold ${
                  status === "✓ in"
                    ? "text-emerald-400"
                    : status === "CPU playing"
                      ? "text-sky-400"
                      : status === "thinking…"
                        ? "text-neutral-400"
                        : "text-neutral-600"
                }`}
              >
                <IconText text={status} />
              </span>
            </div>
            <div className="mt-0.5 flex items-center justify-between text-2xs text-neutral-500">
              <span className="font-money text-brand-400">${seat.budget}</span>
              <span>
                {players.length + (seat.pending?.length ?? 0)}/{seat.roster.length}
              </span>
            </div>
            {players.length > 0 && (
              <p className="mt-1 truncate text-2xs text-neutral-400">
                {players.map((e, j) => (
                  <span key={j} className="mr-1.5">
                    {surname(e!.player.name)} <TierRating rating={e!.player.rating} />
                  </span>
                ))}
              </p>
            )}
          </div>
        );
      })}
      <p className="text-2xs text-neutral-600">
        Tie priority:{" "}
        {state.priority.map((seat, i) => `${i + 1}. ${seat === me ? "You" : state.seats[seat].name}`).join(" · ")}
      </p>
    </div>
  );
}
