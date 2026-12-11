import PlayerSilhouette from "@/components/ui/PlayerSilhouette";
import type { SavedRosterSlot } from "@/domain/gameRecord";

/** One of the starting five: jersey, name, position and season, rating. */
export default function HomeCourtStarter({ slot }: { slot: SavedRosterSlot }) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-neutral-800/80 bg-neutral-950/85 px-2.5 py-1.5">
      <PlayerSilhouette
        teams={slot.team ? [slot.team] : undefined}
        number={slot.double_zero ? "00" : (slot.number ?? undefined)}
        name={slot.name}
        className="h-9 w-9 shrink-0"
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-white">{slot.name}</p>
        <p className="truncate font-mono text-3xs text-neutral-500">
          {slot.position_assigned}
          {slot.season ? ` · ${slot.season}` : ""}
          {slot.team ? ` · ${slot.team}` : ""}
        </p>
      </div>
      <span className="font-mono text-base font-bold text-white">{slot.rating}</span>
    </div>
  );
}
