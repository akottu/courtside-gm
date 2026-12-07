import BidInput from "@/components/draft/BidInput";
import PlayerCard from "@/components/draft/PlayerCard";
import LiveClock from "@/components/play/LiveClock";
import { owesMove, type GroupMatchRow, type GroupMemberRow, type RoundBid } from "@/hooks/groupClient";
import { groupBidders, groupCurrentPlayer, groupOwing, type GroupState } from "@/domain/pvp/groupDraft";
import type { RosterEntry } from "@/domain/types";
import { ASYNC_MOVE_HOURS, missesToTakeover } from "@/domain/pvp/pvp";
import { teamMoney } from "@/domain/pvp/tagTeam";
import TeamBidPanel from "./TeamBidPanel";

/**
 * The middle of a round-by-round group draft: the player up, the clock, and
 * your bid (or why you can't bid, or what you've locked in), with your
 * team's bids so far in Tag Team.
 */
export default function GroupBidArea({
  match,
  state,
  members,
  userId,
  myBid,
  roundBids,
  busy,
  toPlace,
  penaltyMode,
  onBid,
  onTimeout,
}: {
  match: GroupMatchRow;
  state: GroupState;
  members: GroupMemberRow[];
  userId: string;
  myBid: { passed: boolean; amount: number } | null;
  roundBids: RoundBid[];
  busy: boolean;
  toPlace: RosterEntry | null;
  penaltyMode: boolean;
  onBid: (passed: boolean, amount?: number) => void;
  onTimeout: () => void;
}) {
  const live = match.format === "live";
  const me = state.seats.findIndex((s) => s.userId === userId);
  const mine = state.seats[me];
  const player = groupCurrentPlayer(state);
  const bidders = groupBidders(state);
  const median = state.rule === "median";
  const teams = state.teams;
  const myTeam = teams && me >= 0 ? teams[me] : null;
  const memberOf = (seat: number) => members.find((m) => m.user_id === state.seats[seat].userId);
  const myMember = members.find((m) => m.user_id === userId);
  // While the CPU bids for you, you can still bid yourself to take the seat back.
  const iOwe = myMember ? owesMove(match, { ...myMember, cpu: false }) : false;
  const waitingOn = groupOwing(state).filter((seat) => {
    const m = memberOf(seat);
    return m ? owesMove(match, m) : true;
  });
  const name = (seat: number) => (seat === me ? "You" : state.seats[seat].name);
  const theirMoney =
    myTeam !== null
      ? teamMoney(state, 1 - myTeam)
      : Math.max(0, ...state.seats.filter((_, i) => i !== me).map((s) => s.budget));
  const note =
    "w-full rounded-xl border border-neutral-800 bg-neutral-900 px-4 py-3 text-center text-sm text-neutral-400";

  return (
    <>
      {myMember?.cpu ? (
        <p className="w-full rounded-xl border border-sky-500/40 bg-sky-500/10 px-4 py-2.5 text-center text-xs text-sky-200">
          You missed {missesToTakeover(match.format)} bids in a row, so the CPU has been bidding for you. Bid to take
          your seat back.
        </p>
      ) : (myMember?.misses ?? 0) > 0 ? (
        <p className="w-full rounded-xl border border-brand-500/40 bg-brand-500/10 px-4 py-2.5 text-center text-xs text-brand-200">
          You ran out of time {myMember!.misses === 1 ? "once" : `${myMember!.misses} times`} in a row. Miss{" "}
          {missesToTakeover(match.format) - myMember!.misses} more and the CPU bids for you.
        </p>
      ) : null}
      {toPlace && (
        <p className="animate-pop w-full rounded-xl border border-brand-500/40 bg-brand-500/10 px-4 py-2.5 text-center text-sm font-semibold text-brand-300">
          You won {toPlace.player.name} for ${toPlace.paid}!{" "}
          {penaltyMode ? "No open slot is a natural fit, so pick one (penalty shown)" : "Pick his roster slot"}
          <span className="md:hidden"> below</span>
          {player && bidders.includes(me) && mine.budget > 0 ? ", then bid on the next player." : "."}
        </p>
      )}
      {!player ? (
        <p className="py-10 text-sm text-neutral-500">Wrapping up the draft…</p>
      ) : (
        <>
          {match.round_deadline &&
            (live ? (
              <LiveClock key={match.round_deadline} deadline={match.round_deadline} onExpire={onTimeout} />
            ) : (
              <LiveClock
                key={match.round_deadline}
                small
                label="Time to bid"
                warnAt={3600}
                deadline={match.round_deadline}
                onExpire={() => {
                  // The late GMs can still bid until someone else calls time.
                  if (!iOwe) onTimeout();
                }}
              />
            ))}
          <PlayerCard key={player.id} player={player} showRating size="md" />
          {!bidders.includes(me) ? (
            <p className={note}>Your roster is full. Sit back and watch the rest go.</p>
          ) : mine.budget <= 0 ? (
            <p className={note}>
              {median
                ? "You're out of money, so you sit out the bidding. You'll fill your roster with players nobody takes, for free."
                : "You're out of budget, so you bid $0 automatically."}
            </p>
          ) : iOwe && toPlace ? (
            <p className={note}>Place {toPlace.player.name} to unlock your bid.</p>
          ) : !iOwe ? (
            <div className="w-full rounded-xl border border-brand-500/40 bg-brand-500/5 px-4 py-3 text-center">
              <p className="text-sm font-semibold text-brand-300">
                Locked in: {myBid ? (myBid.passed ? "pass" : `$${myBid.amount}`) : "your bid"}
              </p>
              <p className="mt-1 text-xs text-neutral-500">
                {live
                  ? "Waiting for the others, or the clock."
                  : "Waiting for the others. You can close this page; it'll be here when you come back."}
              </p>
            </div>
          ) : (
            <BidInput
              key={`${state.history.length}-${player.id}`}
              budget={mine.budget}
              opponentBudget={theirMoney}
              disabled={busy}
              disabledReason="Sending your bid…"
              timed={false}
              onSubmit={(amount) => onBid(false, amount)}
              onPass={() => onBid(true)}
            />
          )}
          {myTeam !== null && bidders.includes(me) && (
            <TeamBidPanel
              state={state}
              me={me}
              bids={roundBids}
              coveredByCpu={(seat) => Boolean(memberOf(seat)?.cpu)}
            />
          )}
          {median && iOwe && !toPlace && (
            <p className="text-center text-2xs text-neutral-500">
              Aim for what you think the middle of the room will bid: too high loses just like too low.
            </p>
          )}
          <p className="text-center text-2xs text-neutral-600">
            {iOwe
              ? live
                ? "If the clock runs out before you bid, you pass."
                : `You have ${ASYNC_MOVE_HOURS} hours per player. Run out and the others can call time, which counts as a pass.`
              : waitingOn.length
                ? `Waiting on ${waitingOn.map(name).join(", ")}`
                : ""}
          </p>
        </>
      )}
    </>
  );
}
