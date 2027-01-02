import Eyebrow from "@/components/kit/Eyebrow";
import NoteChip, { type PlayerNote } from "./NoteChip";
import type { SeatTag } from "@/domain/draft/seatTag";
import SeatCard from "./SeatCard";
import PlayerSilhouette from "@/components/ui/PlayerSilhouette";
import TraitChip from "@/components/ui/TraitChip";
import { playerAdjustments, type Adjustment } from "@/domain/draft/adjustments";
import { penaltyForSlot } from "@/domain/draft/positionPenalty";
import NetAdjustment from "@/components/ui/NetAdjustment";
import { teamAbbrev, countryCode } from "@/domain/draft/chemistry";
import TierRating from "@/components/ui/TierRating";
import { ROSTER_POSITIONS, jerseyNumber, playerLine } from "@/domain/types";
import type { RosterEntry } from "@/domain/types";
import { kitSeason } from "@/domain/players/jerseyEras";

interface RosterSlotProps {
  entry: RosterEntry | null;
  index: number;
  placeable?: boolean;
  penalty?: number;
  /** Show the player's rating and any position penalty on the results screen. */
  showRating?: boolean;
  /** Set of slot indexes that share a team with this slot (chemistry highlight). */
  chemistrySlots?: Set<number>;
  /** The chemistry bonus this slot receives (e.g. 1 or 2). */
  chemistryBonus?: number;
  /** Pool category — shows country code instead of team in international pool. */
  category?: string;
  /** Slot label for modes with their own slots (Blacktop "G", Full GM "6th"). */
  slotLabel?: string;
  /** Position penalty function for modes with their own slots. */
  slotPenalty?: (positions: string[], slotIndex: number) => number;
  onPlace?: (index: number) => void;
  /** Hide the price (Snake Draft has no money). */
  noPrice?: boolean;
  /** A chip after the name (One-Man Show's ⭐ ×2 / ×0.5). */
  note?: PlayerNote;
  /** What the mode says about him, for a card's plate (src/domain/draft/seatTag). */
  tag?: SeatTag | null;
  /** A bench card: it takes its cell's width (BenchGrid). */
  fill?: boolean;
  /** "card": a card standing at its spot on the court (SeatCard, in a SeatCourt); "row" (the default): a row. */
  look?: "row" | "card";
  /** A mode's own lines after out of position and chemistry (Locker Room's bonuses). */
  extraAdjustments?: Adjustment[];
}

export default function RosterSlot({
  entry,
  index,
  placeable = false,
  penalty,
  showRating = true,
  chemistrySlots,
  chemistryBonus,
  category,
  slotLabel,
  slotPenalty: slotPenaltyFn = penaltyForSlot,
  noPrice = false,
  note,
  tag,
  onPlace,
  look = "row",
  fill = false,
  extraAdjustments,
}: RosterSlotProps) {
  const positionLabel = slotLabel ?? ROSTER_POSITIONS[index];

  if (look === "card") {
    const teammates = (chemistrySlots?.has(index) ?? false) && !!chemistryBonus;
    // The position on the card's chip; a mode's note on the seat (Full GM's "6th · ×0.8") goes on an open seat and
    // only (a filled seat's weight comes in its note).
    const [position, slotNote] = positionLabel.split(" · ");
    return (
      <SeatCard
        entry={entry}
        label={position}
        slotNote={slotNote}
        fill={fill}
        index={index}
        adjustments={
          entry && showRating
            ? playerAdjustments({
                penalty: slotPenaltyFn(entry.player.positions, index),
                chemistry: teammates ? chemistryBonus : 0,
                extra: extraAdjustments,
              })
            : []
        }
        placeable={placeable}
        placePenalty={penalty}
        onPlace={onPlace}
        noPrice={noPrice}
        showRating={showRating}
        note={note}
        tag={tag}
      />
    );
  }

  let slot;
  if (!entry) {
    slot = placeable ? (
      <button
        onClick={() => onPlace?.(index)}
        className="flex w-full items-center gap-2 rounded-xl border-2 border-dashed border-brand-400 bg-brand-500/10 px-3 py-3 text-left text-sm font-semibold text-brand-300 transition hover:bg-brand-500/20 animate-pulse"
      >
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-brand-400/60 bg-black/40 text-3xs font-bold">
          {index + 1}
        </span>
        {penalty ? `Place here (-${penalty})` : "Place here"}
      </button>
    ) : (
      <div className="flex min-h-[52px] w-full items-center rounded-xl border border-dashed border-neutral-800 px-3 text-sm text-neutral-500 [.on-court_&]:border-neutral-600 [.on-court_&]:bg-neutral-950/45 [.on-court_&]:text-neutral-300 [.on-court_&]:backdrop-blur-sm">
        Open slot
      </div>
    );
  } else {
    const slotPenalty = showRating ? slotPenaltyFn(entry.player.positions, index) : 0;
    const hasChemistry = chemistrySlots?.has(index) ?? false;
    const playerCountry = entry.player.country;
    const badge =
      category === "international" && playerCountry
        ? countryCode(playerCountry)
        : entry.player.teams[0]
          ? teamAbbrev(entry.player.teams[0])
          : null;

    slot = (
      <div className="flex min-h-[52px] w-full items-center gap-2.5 rounded-xl border border-neutral-800 bg-[#141414] px-2.5 py-2 [.on-court_&]:border-neutral-700/70 [.on-court_&]:bg-neutral-950/55 [.on-court_&]:backdrop-blur-sm">
        <PlayerSilhouette
          teams={entry.player.teams}
          season={kitSeason(entry.player)}
          number={jerseyNumber(entry.player)}
          name={entry.player.name}
          className="h-9 w-9"
        />
        {/* Two lines, so the name always gets the full width: the name, then the position and the
            results screen's columns: price, rating, and the net of his adjustments (out of
            position, chemistry: tap for which). Nothing shifts when one appears. */}
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-1.5">
            <p className="font-player truncate text-sm font-semibold text-white">{entry.player.name}</p>
            {note && <NoteChip note={note} />}
            {badge && (
              <span
                className={`shrink-0 rounded px-1 py-0.5 text-4xs font-bold leading-none ${
                  hasChemistry ? "bg-emerald-500/20 text-emerald-400" : "bg-neutral-800 text-neutral-500"
                }`}
              >
                {badge}
              </span>
            )}
          </div>
          <div className="flex items-center justify-between gap-2">
            <p className="min-w-0 truncate text-xs text-neutral-400">{playerLine(entry.player)}</p>
            <div className="flex shrink-0 items-center gap-1.5">
              {!noPrice && <span className="w-7 text-right font-money text-xs text-brand-400">${entry.paid}</span>}
              {showRating ? (
                <>
                  <TierRating
                    rating={entry.player.rating}
                    shown={entry.player.rating}
                    className="w-6 text-right font-rating text-sm font-bold"
                  />
                  <NetAdjustment
                    items={playerAdjustments({
                      penalty: slotPenalty,
                      chemistry: hasChemistry ? chemistryBonus : 0,
                      extra: extraAdjustments,
                    })}
                    className="w-7 text-3xs"
                  />
                </>
              ) : null}
            </div>
          </div>
          <TraitChip playerId={entry.player.id} />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <Eyebrow
        as="span"
        size="sm"
        className="pl-1 text-neutral-400 [.on-court_&]:self-start [.on-court_&]:rounded-md [.on-court_&]:px-1.5 [.on-court_&]:py-0.5 [.on-court_&]:text-neutral-200 [.on-court_&]:bg-neutral-950/60 [.on-court_&]:backdrop-blur-sm"
      >
        {positionLabel}
      </Eyebrow>
      {slot}
    </div>
  );
}
