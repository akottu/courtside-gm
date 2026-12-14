import NetAdjustment from "@/components/ui/NetAdjustment";
import PlayerSilhouette from "@/components/ui/PlayerSilhouette";
import TierRating from "@/components/ui/TierRating";
import type { Adjustment } from "@/domain/draft/adjustments";
import { jerseyNumber, type RosterEntry } from "@/domain/types";
import NoteChip, { type PlayerNote } from "./NoteChip";

/**
 * One seat of a lineup as a card standing at its spot on the court (SeatCourt): the jersey, the name, the rating,
 * what he cost and the net of his adjustments (tap for which). Small on a phone (the last name only), a little
 * bigger from md up. An open seat is a dashed card with its position; one a pick can go in pulses and places him.
 */
export default function SeatCard({
  entry,
  label,
  index,
  adjustments = [],
  teammates = false,
  placeable = false,
  placePenalty,
  onPlace,
  noPrice = false,
  showRating = true,
  note,
}: {
  entry: RosterEntry | null;
  /** The seat's position ("PG", Blacktop's "G"). */
  label: string;
  index: number;
  adjustments?: Adjustment[];
  /** He shares a team with another starter: the chemistry highlight. */
  teammates?: boolean;
  placeable?: boolean;
  /** Points he'd lose here (shown on the seat while placing). */
  placePenalty?: number;
  onPlace?: (index: number) => void;
  noPrice?: boolean;
  showRating?: boolean;
  note?: PlayerNote;
}) {
  const size = "w-16 md:w-24";
  if (!entry) {
    const open = "flex aspect-[4/5] flex-col items-center justify-center rounded-xl border-2 border-dashed";
    return placeable ? (
      <button
        onClick={() => onPlace?.(index)}
        className={`${open} ${size} animate-pulse border-brand-400 bg-brand-500/20 text-brand-200 transition hover:bg-brand-500/30`}
      >
        <span className="text-sm font-black md:text-base">{label}</span>
        <span className="text-4xs font-bold md:text-3xs">Place here</span>
        {placePenalty ? <span className="text-4xs font-bold text-red-300 md:text-3xs">-{placePenalty}</span> : null}
      </button>
    ) : (
      <div className={`${open} ${size} border-white/25 bg-black/35 text-white/60 backdrop-blur-sm`}>
        <span className="text-sm font-black md:text-base">{label}</span>
        <span className="text-4xs md:text-3xs">Open</span>
      </div>
    );
  }
  const p = entry.player;
  const last = p.name.split(" ").slice(-1)[0];
  return (
    <div
      className={`relative flex flex-col items-center rounded-xl border bg-neutral-950/80 px-1 pb-1 pt-1.5 backdrop-blur-sm ${size} ${
        teammates ? "border-emerald-400/60" : "border-white/15"
      }`}
    >
      <span className="absolute -left-1.5 -top-1.5 rounded-md bg-black/80 px-1 py-px text-4xs font-bold text-white md:text-3xs">
        {label}
      </span>
      <PlayerSilhouette
        teams={p.teams}
        season={p.season}
        number={jerseyNumber(p)}
        name={p.name}
        className="h-9 w-9 md:h-12 md:w-12"
      />
      <span className="mt-0.5 w-full truncate text-center text-3xs font-bold leading-tight text-white md:hidden">
        {last}
      </span>
      <span className="mt-0.5 line-clamp-2 hidden w-full text-center text-2xs font-bold leading-tight text-white md:block">
        {p.name}
      </span>
      {note && (
        <span className="mt-0.5 hidden md:block">
          <NoteChip note={note} />
        </span>
      )}
      {showRating && (
        <span className="mt-0.5 flex w-full items-center justify-center gap-1.5 text-3xs font-bold md:text-2xs">
          {!noPrice && <span className="hidden font-mono text-brand-400 md:inline">${entry.paid}</span>}
          <TierRating rating={p.rating} shown={p.rating} className="font-mono" />
          <NetAdjustment items={adjustments} />
        </span>
      )}
    </div>
  );
}
