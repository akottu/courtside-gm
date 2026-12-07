"use client";

import { PoolLabel } from "@/components/ui/TeamBadge";
import Icon, { IconText } from "@/components/ui/Icon";
import { useState } from "react";
import GameNav from "@/components/play/GameNav";
import { backTargetOf } from "@/components/play/BackButton";
import BidInput from "@/components/draft/BidInput";
import PlayerCard from "@/components/draft/PlayerCard";
import RosterSlot from "@/components/draft/RosterSlot";
import SiteHeader from "@/components/site/SiteHeader";
import LiveClock from "@/components/play/LiveClock";
import { owesMove, type GroupMatchRow, type GroupMemberRow, type RoundBid } from "@/hooks/groupClient";
import {
  groupBidders,
  groupCurrentPlayer,
  groupOwing,
  groupPlacementOptions,
  groupToPlace,
  type GroupState,
} from "@/domain/pvp/groupDraft";
import { penaltyForSlot } from "@/domain/draft/positionPenalty";
import { useScrollIntoView } from "@/hooks/useScrollIntoView";
import { ASYNC_MOVE_HOURS, missesToTakeover } from "@/domain/pvp/pvp";
import { categoryName } from "@/domain/simulation/stats";
import { rosterLiveScore } from "@/domain/modes/liveScore";
import { describeRound } from "./describeRound";
import RoundReveal from "./RoundReveal";
import TeamBidPanel from "./TeamBidPanel";
import { teamMoney, teamSeats } from "@/domain/pvp/tagTeam";
import ModeRulesButton from "./ModeRulesButton";

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex min-h-[70vh] max-w-4xl flex-col gap-5 px-4 py-10">
        <ModeRulesButton />
        {children}
      </main>
    </>
  );
}

/** A round-by-round group draft in progress: one player up at a time. */
export default function GroupRounds({
  match,
  state,
  members,
  userId,
  myBid,
  roundBids,
  busy,
  errorLine,
  onBid,
  onTimeout,
  onPlace,
}: {
  match: GroupMatchRow;
  state: GroupState;
  members: GroupMemberRow[];
  userId: string;
  myBid: { passed: boolean; amount: number } | null;
  /** The bids in on the player up that you may see: yours and, in Tag Team, your teammates'. */
  roundBids: RoundBid[];
  busy: boolean;
  errorLine: React.ReactNode;
  onBid: (passed: boolean, amount?: number) => void;
  onTimeout: () => void;
  onPlace: (slot: number) => void;
}) {
  const [showLog, setShowLog] = useState(false);
  // On phones, bring the latest result back into view after each round.
  const centerRef = useScrollIntoView<HTMLDivElement>(state.history.length);
  const live = match.format === "live";
  const me = state.seats.findIndex((s) => s.userId === userId);
  const mine = state.seats[me];
  const player = groupCurrentPlayer(state);
  const bidders = groupBidders(state);
  const owing = groupOwing(state);
  const memberOf = (seat: number) => members.find((m) => m.user_id === state.seats[seat].userId);
  const myMember = members.find((m) => m.user_id === userId);
  // While the CPU bids for you, you can still bid yourself to take the seat back.
  const iOwe = myMember ? owesMove(match, { ...myMember, cpu: false }) : false;
  const waitingOn = owing.filter((seat) => {
    const m = memberOf(seat);
    return m ? owesMove(match, m) : true;
  });
  const lastBid = [...state.history].reverse().find((h) => h.how !== "free");
  const median = state.rule === "median";
  const filled = (seat: number) =>
    state.seats[seat].roster.filter(Boolean).length + (state.seats[seat].pending?.length ?? 0);
  const toPlace = me >= 0 ? groupToPlace(state, me) : null;
  const options = me >= 0 ? groupPlacementOptions(state, me) : [];
  const openCount = mine ? mine.roster.filter((e) => e === null).length : 0;
  // No zero-penalty fit: every open slot is offered, each with its penalty.
  const penaltyMode = Boolean(toPlace) && options.length === openCount;
  const name = (seat: number) => (seat === me ? "You" : state.seats[seat].name);
  // Tag Team: you bid your share, your team's bid is its GMs' total, and the roster is the team's.
  const teams = state.teams;
  const myTeam = teams && me >= 0 ? teams[me] : null;
  const theirMoney =
    myTeam !== null
      ? teamMoney(state, 1 - myTeam)
      : Math.max(...state.seats.filter((_, i) => i !== me).map((s) => s.budget));

  return (
    <Shell>
      <div className="text-center">
        <p className="text-xs font-bold uppercase tracking-widest text-brand-400">
          {teams ? "Tag Team" : "Group draft"} &middot;{" "}
          <PoolLabel id={match.category} name={categoryName(match.category)} /> &middot;{" "}
          {teams ? `${teamSeats(state, 0).length}v${teamSeats(state, 1).length}` : `${state.seats.length} GMs`} &middot;{" "}
          {live ? "Live" : "Round by round"}
        </p>
        <h1 className="mt-1 text-2xl font-extrabold text-white">
          {player
            ? `Player ${state.history.filter((h) => h.how !== "requeued").length + 1} of ${state.pool.length}`
            : "Wrapping up…"}
        </h1>
        {(median || teams) && (
          <p className="mx-auto mt-2 max-w-xl rounded-xl border border-neutral-800 bg-neutral-900/60 px-4 py-2 text-sm text-neutral-300">
            {median ? (
              <>
                <span className="font-bold text-white">The middle bid wins, not the highest.</span> Everyone bids blind;
                the bids are lined up low to high and the one in the middle gets him, at that price.
              </>
            ) : (
              <>
                <span className="font-bold text-white">Your team&rsquo;s bid is your bids added up.</span> The higher
                team total wins him, and each of you pays only your own part.
              </>
            )}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-[1fr_minmax(0,320px)_1fr]">
        <div className="order-2 md:order-1">
          <h2 className="mb-2 text-sm font-semibold text-neutral-400">
            {myTeam !== null ? `Team ${myTeam + 1}'s roster` : "Your roster"}{" "}
            <span className="text-neutral-600">
              &middot; ${mine?.budget ?? 0} left
              {myTeam !== null && <> (team ${teamMoney(state, myTeam)})</>}
            </span>
            {mine && rosterLiveScore(mine.roster, match.category) !== null && (
              <span className="text-neutral-600">
                {" "}
                &middot; team score{" "}
                <span className="font-mono text-white">{rosterLiveScore(mine.roster, match.category)!.toFixed(1)}</span>
              </span>
            )}
          </h2>
          <div className="flex flex-col gap-2">
            {mine?.roster.map((entry, i) => (
              <RosterSlot
                key={i}
                entry={entry}
                index={i}
                placeable={Boolean(toPlace) && options.includes(i) && !busy}
                penalty={penaltyMode && toPlace ? penaltyForSlot(toPlace.player.positions, i) : undefined}
                onPlace={onPlace}
              />
            ))}
          </div>
          <p className="mt-2 text-2xs text-neutral-600">
            When only one slot makes sense, your player goes there on their own.
          </p>
        </div>

        <div ref={centerRef} className="order-1 flex flex-col items-center gap-4 md:order-2">
          {lastBid && <RoundReveal key={lastBid.round} entry={lastBid} state={state} me={me} />}
          {myMember?.cpu ? (
            <p className="w-full rounded-xl border border-sky-500/40 bg-sky-500/10 px-4 py-2.5 text-center text-xs text-sky-200">
              You missed {missesToTakeover(match.format)} bids in a row, so the CPU has been bidding for you. Bid to
              take your seat back.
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
              {(mine.pending?.length ?? 0) > 1 && (
                <span className="block text-xs font-normal text-brand-200/70">
                  {mine.pending!.length - 1} more to place after this one
                </span>
              )}
            </p>
          )}
          {player && (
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
                <p className="w-full rounded-xl border border-neutral-800 bg-neutral-900 px-4 py-3 text-center text-sm text-neutral-400">
                  Your roster is full. Sit back and watch the rest go.
                </p>
              ) : mine.budget <= 0 ? (
                <p className="w-full rounded-xl border border-neutral-800 bg-neutral-900 px-4 py-3 text-center text-sm text-neutral-400">
                  {median
                    ? "You're out of money, so you sit out the bidding. You'll fill your roster with players nobody takes, for free."
                    : "You're out of budget, so you bid $0 automatically."}
                </p>
              ) : iOwe && toPlace ? (
                <p className="w-full rounded-xl border border-neutral-800 bg-neutral-900 px-4 py-3 text-center text-sm text-neutral-400">
                  Place {toPlace.player.name} to unlock your bid.
                </p>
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
          <GameNav origin={backTargetOf(match)} />
          {errorLine}
        </div>

        <div className="order-3">
          <h2 className="mb-2 text-sm font-semibold text-neutral-400">
            {teams ? `Team ${2 - (myTeam ?? 0)} has $${teamMoney(state, 1 - (myTeam ?? 0))}` : "The table"}
          </h2>
          <ul className="flex flex-col gap-1.5">
            {state.seats.map((seat, i) => {
              const m = memberOf(i);
              const bidding = bidders.includes(i);
              const owes = m ? owesMove(match, m) : false;
              const status = !bidding
                ? "full"
                : m?.cpu
                  ? "CPU playing"
                  : seat.budget <= 0
                    ? median
                      ? "out of money"
                      : "$0 auto"
                    : owes
                      ? "thinking…"
                      : "✓ in";
              return (
                <li
                  key={seat.userId}
                  className={`rounded-xl border px-3 py-2 ${i === me ? "border-brand-500/50 bg-brand-500/5" : "border-neutral-800 bg-neutral-900/40"}`}
                >
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="min-w-0 truncate font-semibold text-white">
                      {teams && <span className="mr-1 text-2xs font-bold text-neutral-500">T{teams[i] + 1}</span>}
                      {name(i)}
                    </span>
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
                  <p className="mt-0.5 font-mono text-2xs text-neutral-500">
                    ${seat.budget} left &middot; {filled(i)}/5
                    {rosterLiveScore(seat.roster, match.category) !== null && (
                      <> &middot; score {rosterLiveScore(seat.roster, match.category)!.toFixed(1)}</>
                    )}
                    {seat.pending?.length ? (
                      <span className="font-sans text-brand-400/80"> &middot; {seat.pending.length} to place</span>
                    ) : null}
                    {seat.roster.some(Boolean) && (
                      <span className="font-sans">
                        {" · "}
                        {seat.roster
                          .filter(Boolean)
                          .map((e) => e!.player.name.split(" ").slice(-1)[0])
                          .join(", ")}
                      </span>
                    )}
                  </p>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-2xs text-neutral-600">
            Tie priority: {state.priority.map((seat, i) => `${i + 1}. ${name(seat)}`).join(" · ")}
          </p>
        </div>
      </div>

      {state.history.length > 0 && (
        <section className="rounded-2xl border border-neutral-800 bg-neutral-900/60">
          <button
            onClick={() => setShowLog((v) => !v)}
            className="flex w-full items-center justify-between px-5 py-4 text-left"
          >
            <span className="text-sm font-bold uppercase tracking-widest text-brand-400">Draft so far</span>
            <span className="text-neutral-500">
              <Icon name={showLog ? "keyboard_arrow_up" : "keyboard_arrow_down"} />
            </span>
          </button>
          {showLog && (
            <ol className="flex flex-col gap-1 px-5 pb-5 text-xs text-neutral-400">
              {[...state.history].reverse().map((h) => (
                <li key={h.round}>
                  <span className="font-mono text-neutral-600">{h.round}.</span> {describeRound(h, state, me)}
                </li>
              ))}
            </ol>
          )}
        </section>
      )}
    </Shell>
  );
}
