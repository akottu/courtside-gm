"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import { useState } from "react";
import Icon, { IconText } from "@/components/ui/Icon";
import TierRating from "@/components/ui/TierRating";
import { playerLine } from "@/domain/types";
import type { GroupHistoryEntry, GroupState } from "@/domain/pvp/groupDraft";
import { teamSeats } from "@/domain/pvp/tagTeam";

// Columns: # · rating · player · your bid · who won it, for how much.
const GRID =
  "grid grid-cols-[1.5rem_1.75rem_minmax(0,1fr)_3rem_7rem] items-center gap-1.5 sm:grid-cols-[1.75rem_2rem_minmax(0,1fr)_3.5rem_9rem] sm:gap-2";

/**
 * Every player settled so far in a round-by-round group draft, latest first.
 * In a team draft (Tag Team) each player also shows what each GM on each team
 * put in, and the team's total.
 */
export default function GroupDraftHistory({ state, me }: { state: GroupState; me: number }) {
  const [open, setOpen] = useState(false);
  if (state.history.length === 0) return null;
  const teams = state.teams;
  const mineWon = (winner: number | null) =>
    winner !== null && (winner === me || (!!teams && me >= 0 && teams[me] === teams[winner]));
  const winnerName = (winner: number) =>
    teams
      ? mineWon(winner)
        ? "Your team"
        : me >= 0
          ? "Their team"
          : `Team ${teams[winner] + 1}`
      : winner === me
        ? "You"
        : state.seats[winner].name;
  return (
    <div className="rounded-2xl border border-neutral-800 bg-neutral-900/60">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between px-5 py-4 text-left"
        aria-expanded={open}
      >
        <Eyebrow as="span" size="lg" className="text-brand-400">
          Draft history
        </Eyebrow>
        <span className="text-neutral-500">
          <Icon name={open ? "keyboard_arrow_up" : "keyboard_arrow_down"} />
        </span>
      </button>
      {open && (
        <div className="border-t border-neutral-800 px-2 py-3 sm:px-4">
          <div className={`${GRID} px-2 pb-1.5 text-3xs font-bold uppercase tracking-wider text-neutral-600 sm:px-3`}>
            <span className="text-center">#</span>
            <span className="text-center">Ovr</span>
            <span>Player</span>
            <span className="text-center">You</span>
            <span className="text-right">Won by</span>
          </div>
          <div className="flex flex-col gap-1.5">
            {[...state.history].reverse().map((h) => {
              const mine = h.bids.find((b) => b.seat === me);
              const won = mineWon(h.winner);
              return (
                <div
                  key={h.round}
                  className={`${GRID} rounded-xl px-2 py-2 sm:px-3 ${
                    won
                      ? "border border-green-900/30 bg-green-950/20"
                      : h.how === "requeued"
                        ? "border border-yellow-900/30 bg-yellow-950/20"
                        : "bg-neutral-800/30"
                  }`}
                >
                  <span className="flex h-6 w-6 items-center justify-center justify-self-center rounded-full bg-neutral-700/60 text-2xs font-bold text-neutral-300">
                    {h.round}
                  </span>
                  <TierRating rating={h.player.rating} className="text-center font-rating text-sm font-bold" />
                  <span className="min-w-0 leading-tight">
                    <span className="font-player block truncate text-sm font-medium text-neutral-100">
                      {h.player.name}
                    </span>
                    <span className="block truncate text-2xs text-neutral-500">{playerLine(h.player)}</span>
                  </span>
                  <span className="text-center font-num text-xs text-neutral-300">
                    {h.how === "free" || !mine ? "–" : mine.passed ? "pass" : `$${mine.amount}`}
                  </span>
                  <span
                    className={`truncate text-right text-xs ${won ? "font-semibold text-green-400" : h.winner === null ? "text-yellow-500" : "text-neutral-300"}`}
                  >
                    <IconText
                      text={
                        h.how === "requeued"
                          ? "↩ Back of the line"
                          : `${winnerName(h.winner!)} · ${h.how === "free" ? "free" : `$${h.amountPaid}`}`
                      }
                    />
                  </span>
                  {teams && h.how !== "free" && <TeamBids state={state} me={me} h={h} />}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/** Under a player in a team draft: each team's bids, one line a team, yours first. */
function TeamBids({ state, me, h }: { state: GroupState; me: number; h: GroupHistoryEntry }) {
  const teams = state.teams!;
  const myTeam = me >= 0 ? teams[me] : 0;
  const order = [myTeam, 1 - myTeam];
  const seatName = (seat: number) => (seat === me ? "You" : state.seats[seat].name);
  return (
    <div className="col-span-full mt-1 flex flex-col gap-0.5 border-t border-neutral-800/60 pt-1.5 pl-8 text-2xs sm:pl-10">
      {order.map((team) => {
        const bids = teamSeats(state, team).map((seat) => ({ seat, b: h.bids.find((x) => x.seat === seat) }));
        const total = bids.reduce((sum, { b }) => sum + (b && !b.passed ? b.amount : 0), 0);
        const label = me >= 0 ? (team === myTeam ? "Your team" : "Their team") : `Team ${team + 1}`;
        return (
          <p key={team} className="flex flex-wrap items-baseline gap-x-2 text-neutral-400">
            <span
              className={`w-24 shrink-0 font-bold ${team === myTeam && me >= 0 ? "text-brand-400" : "text-neutral-300"}`}
            >
              {label} <span className="font-money">${total}</span>
            </span>
            {bids.map(({ seat, b }) => (
              <span key={seat} className="whitespace-nowrap">
                {seatName(seat)}{" "}
                <span className="font-money text-neutral-200">{!b ? "–" : b.passed ? "pass" : `$${b.amount}`}</span>
              </span>
            ))}
          </p>
        );
      })}
    </div>
  );
}
