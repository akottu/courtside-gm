"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import { useState } from "react";
import Icon from "@/components/ui/Icon";
import PlayerSilhouette from "@/components/ui/PlayerSilhouette";
import type { GroupBid, GroupHistoryEntry, GroupState } from "@/domain/pvp/groupDraft";
import { jerseyNumber } from "@/domain/types";
import BidLadder from "./BidLadder";
import TeamBidBars from "./TeamBidBars";
import { kitSeason } from "@/domain/players/jerseyEras";

/**
 * The player just settled in a round-by-round group draft, with every bid:
 * a ladder high to low with the winner marked (in Read the Room the middle
 * one), or in Tag Team each team's total split into who put in what.
 * `big` is the reveal right after he's settled; otherwise a one-line summary
 * whose bids open on a tap.
 */
export default function RoundReveal({
  entry,
  state,
  me,
  big = false,
}: {
  entry: GroupHistoryEntry;
  state: GroupState;
  me: number;
  big?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const name = (seat: number) => (seat === me ? "You" : state.seats[seat].name);
  const teams = state.teams;
  const winnerName =
    entry.winner === null
      ? null
      : teams
        ? me >= 0 && teams[me] === teams[entry.winner]
          ? "Your team"
          : `Team ${teams[entry.winner] + 1}`
        : name(entry.winner);
  const mine =
    entry.winner !== null && (entry.winner === me || (!!teams && me >= 0 && teams[me] === teams[entry.winner]));
  const headline =
    entry.how === "requeued"
      ? `${entry.player.name}: nobody bid, back of the line`
      : `${entry.player.name} → ${winnerName} ${entry.how === "free" ? "for free" : `for $${entry.amountPaid}`}`;
  const bids =
    entry.how === "requeued" || entry.how === "free" ? null : teams ? (
      <TeamBidBars entry={entry} state={state} me={me} name={name} />
    ) : (
      <BidLadder entry={entry} median={state.rule === "median"} name={name} me={me} />
    );

  if (!big) {
    return (
      <section aria-label="The last player" className="w-full rounded-xl border border-neutral-800 bg-neutral-900/60">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          disabled={!bids}
          className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left"
        >
          <span className="min-w-0">
            <Eyebrow as="span" size="xs" className="block text-neutral-500">
              Last player
            </Eyebrow>
            <span className={`block truncate text-sm font-semibold ${mine ? "text-brand-300" : "text-neutral-200"}`}>
              {headline}
            </span>
          </span>
          {bids && (
            <span className="inline-flex shrink-0 items-center gap-0.5 text-2xs text-neutral-400">
              {open ? "Hide" : "Every bid"} <Icon name={open ? "keyboard_arrow_up" : "keyboard_arrow_down"} />
            </span>
          )}
        </button>
        {open && bids && (
          <div className="border-t border-neutral-800 px-3 py-2.5">
            {bids}
            <Sidelines entry={entry} name={name} />
          </div>
        )}
      </section>
    );
  }

  return (
    <section
      aria-label="The last player"
      className="flex w-full animate-pop flex-col items-center gap-3 rounded-2xl border border-neutral-800 bg-neutral-900 p-4 text-center"
    >
      <div className="flex items-center gap-2.5">
        <PlayerSilhouette
          teams={entry.player.teams}
          season={kitSeason(entry.player)}
          number={jerseyNumber(entry.player)}
          name={entry.player.name}
          className="h-10 w-10"
        />
        <p className={`text-base font-bold ${mine ? "text-brand-300" : "text-white"}`}>{headline}</p>
      </div>
      {bids}
      <Sidelines entry={entry} name={name} />
      {entry.how === "priority" && (
        <p className="text-2xs text-neutral-500">
          {entry.amountPaid === 0 && entry.bids.every((b) => b.passed)
            ? "Everyone passed on him twice, so he went to the top of the tie list for $0."
            : "A tie, settled by the tie list."}
        </p>
      )}
    </section>
  );
}

/** Who passed, ran out of time or sat out, under the bids. */
function Sidelines({ entry, name }: { entry: GroupHistoryEntry; name: (seat: number) => string }) {
  if (entry.how === "free") return null;
  const group = (pick: (b: GroupBid) => boolean) => entry.bids.filter(pick).map((b) => name(b.seat));
  const lines = [
    ["Passed", group((b) => b.passed && !b.timedOut && !b.broke && b.dropped === undefined)],
    ["Out of time", group((b) => Boolean(b.timedOut))],
    ["Out of money, sat out", group((b) => Boolean(b.broke))],
    ["Couldn't afford their bid", group((b) => b.dropped !== undefined)],
  ] as const;
  const shown = lines.filter(([, who]) => who.length > 0);
  if (!shown.length) return null;
  return (
    <p className="mt-1 text-2xs text-neutral-500">
      {shown.map(([label, who]) => `${label}: ${who.join(", ")}`).join(" · ")}
    </p>
  );
}
