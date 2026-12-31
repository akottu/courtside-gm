"use client";

import { useState } from "react";
import { playerAdjustments, type Adjustment } from "@/domain/draft/adjustments";
import { chemistryBonuses } from "@/domain/draft/chemistry";
import { ROSTER_SIZE, type RosterEntry, type Side } from "@/domain/types";
import { type PlayerNote } from "./NoteChip";
import PlayerCard from "./PlayerCard";
import RosterTabs from "./RosterTabs";
import type { SeatTag } from "@/domain/draft/seatTag";
import SeatCard from "./SeatCard";
import SeatCourt from "./SeatCourt";
import BenchGrid from "./BenchGrid";

/** One side of a finished game, as its lineup shows. */
export interface LineupSide {
  /** Its tab's name ("Your Squad", "CPU Squad"). */
  label: string;
  roster: (RosterEntry | null)[];
  court: string | undefined;
  /** Its power on the tab: "71.2", or "70.4 → 71.2" when positions and chemistry moved it. */
  power: string;
  /** Show what each player cost (not the other side's in a blind draft, nor a game without money). */
  priced: boolean;
  /** One player kept off the lineup, faded under it (Mulligan's, Sunk Cost's). */
  benched?: RosterEntry | null;
  /** A mode's own lines on each seat's card, after out of position and chemistry (Locker Room's bonuses). */
  extras?: Adjustment[][];
}

/**
 * The final lineups of a game, one side at a time (tabs): its starters as cards at their spots on its court, the
 * rest (Full GM's bench) as cards on the bench under it. Every result screen shows them this way.
 */
export default function FinalLineups({
  user,
  cpu,
  category,
  slotLabel,
  penalty,
  noteFor,
  tagFor,
  benchedLabel,
}: {
  user: LineupSide;
  cpu: LineupSide;
  category: string;
  /** Seat i's label ("PG", Full GM's "SG · ×1.5"). */
  slotLabel: (side: Side, i: number) => string;
  /** Points a player loses in seat i. */
  penalty: (positions: string[], i: number) => number;
  noteFor?: (side: Side, i: number) => PlayerNote | undefined;
  /** What the mode says about the player in seat i, for his card's plate (src/domain/draft/seatTag). */
  tagFor?: (side: Side, i: number) => SeatTag | null;
  /** The seat a benched player is shown under ("Benched"). */
  benchedLabel?: string;
}) {
  const [tab, setTab] = useState<Side>("user");
  const side = tab === "user" ? user : cpu;
  const chem = chemistryBonuses(side.roster, category);
  const position = (i: number) => slotLabel(tab, i).split(" · ")[0];
  const starters = side.roster.slice(0, ROSTER_SIZE);
  // The bench (Full GM's 6th to 13th) as cards, four to a row; a tap opens a player's full card with his weight.
  const bench = side.roster.slice(ROSTER_SIZE).map((entry, j) => {
    const i = ROSTER_SIZE + j;
    return (
      <SeatCard
        key={i}
        fill
        entry={entry}
        label={position(i)}
        index={i}
        adjustments={
          entry
            ? playerAdjustments({
                penalty: penalty(entry.player.positions, i),
                chemistry: chem[i],
                extra: side.extras?.[i],
              })
            : []
        }
        noPrice={!side.priced}
        note={noteFor?.(tab, i)}
        tag={tagFor?.(tab, i)}
      />
    );
  });
  return (
    <div className="flex flex-col gap-3">
      <RosterTabs
        always
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "user", label: user.label, meta: user.power, activeClass: "bg-brand-500/15 text-brand-400" },
          { id: "cpu", label: cpu.label, meta: cpu.power, activeClass: "bg-neutral-800 text-neutral-200" },
        ]}
      />
      {/* Kept to a size where the cards read as a lineup, not lost on a page-wide floor. */}
      <div className="mx-auto w-full max-w-3xl">
        <SeatCourt
          court={side.court}
          labels={starters.map((_, i) => position(i))}
          seats={starters.map((entry, i) => (
            <SeatCard
              key={i}
              entry={entry}
              label={position(i)}
              index={i}
              adjustments={
                entry
                  ? playerAdjustments({
                      penalty: penalty(entry.player.positions, i),
                      chemistry: chem[i],
                      extra: side.extras?.[i],
                    })
                  : []
              }
              noPrice={!side.priced}
              note={noteFor?.(tab, i)}
              tag={tagFor?.(tab, i)}
            />
          ))}
          bench={bench.length > 0 ? <BenchGrid>{bench}</BenchGrid> : undefined}
          below={
            side.benched && (
              <div className="opacity-60">
                <PlayerCard
                  player={side.benched.player}
                  showRating
                  yourBid={side.priced ? side.benched.paid : undefined}
                  positionLabel={benchedLabel}
                  size="row"
                />
              </div>
            )
          }
        />
      </div>
    </div>
  );
}

/** A side's power on its tab: its players' average, then (if positions and chemistry moved it) the final. */
export function powerLine(base: number, final: number): string {
  return final.toFixed(1) === base.toFixed(1) ? final.toFixed(1) : `${base.toFixed(1)} → ${final.toFixed(1)}`;
}
