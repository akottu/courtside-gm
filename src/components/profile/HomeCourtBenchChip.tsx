import type { SavedRosterSlot } from "@/domain/gameRecord";

/** A player off the court: slot, last name, rating. */
export default function HomeCourtBenchChip({ slot }: { slot: SavedRosterSlot }) {
  return (
    <div className="flex items-center gap-1.5 rounded-lg bg-neutral-950/70 px-2 py-1.5 text-xs">
      <span className="w-6 shrink-0 font-mono text-3xs text-neutral-500">{slot.position_assigned}</span>
      <span className="min-w-0 flex-1 truncate font-semibold text-neutral-200">
        {slot.name.split(" ").slice(-1)[0]}
      </span>
      <span className="font-mono text-neutral-400">{slot.rating}</span>
    </div>
  );
}
