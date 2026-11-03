import PlayerSilhouette from "@/components/PlayerSilhouette";
import { ROSTER_POSITIONS } from "@/lib/types";
import type { RosterEntry } from "@/lib/types";

interface RosterSlotProps {
  entry: RosterEntry | null;
  index: number;
  placeable?: boolean;
  penalty?: number;
  onPlace?: (index: number) => void;
}

export default function RosterSlot({ entry, index, placeable = false, penalty, onPlace }: RosterSlotProps) {
  const positionLabel = ROSTER_POSITIONS[index];

  let slot;
  if (!entry) {
    slot = placeable ? (
      <button
        onClick={() => onPlace?.(index)}
        className="flex w-full items-center gap-2 rounded-xl border-2 border-dashed border-amber-400 bg-amber-500/10 px-3 py-3 text-left text-sm font-semibold text-amber-300 transition hover:bg-amber-500/20 animate-pulse"
      >
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-amber-400/60 bg-black/40 text-[10px] font-bold">
          {index + 1}
        </span>
        {penalty ? `Place here (-${penalty})` : "Place here"}
      </button>
    ) : (
      <div className="w-full rounded-xl border-2 border-dashed border-neutral-800 px-3 py-3 text-sm text-neutral-600">
        Open slot
      </div>
    );
  } else {
    slot = (
      <div className="flex w-full items-center gap-2.5 rounded-xl border-2 border-neutral-800 bg-neutral-900 px-2.5 py-2">
        <PlayerSilhouette
          teams={entry.player.teams}
          number={entry.player.number}
          name={entry.player.name}
          className="h-9 w-9"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-white">{entry.player.name}</p>
          <div className="flex items-center justify-between text-xs text-neutral-400">
            <span>{entry.player.positions.join("/")}</span>
            <span className="font-mono text-amber-400">${entry.paid}</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <span className="pl-1 text-[10px] font-bold uppercase tracking-wider text-neutral-600">{positionLabel}</span>
      {slot}
    </div>
  );
}
