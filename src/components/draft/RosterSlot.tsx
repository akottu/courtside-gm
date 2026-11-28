import PlayerSilhouette from "@/components/ui/PlayerSilhouette";
import TraitChip from "@/components/ui/TraitChip";
import { penaltyForSlot } from "@/domain/draft/positionPenalty";
import { teamAbbrev, countryCode } from "@/domain/draft/chemistry";
import { getTier } from "@/domain/players/tiers";
import { ROSTER_POSITIONS } from "@/domain/types";
import type { Player, RosterEntry } from "@/domain/types";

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
  onPlace,
}: RosterSlotProps) {
  const positionLabel = slotLabel ?? ROSTER_POSITIONS[index];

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
      <div className="flex min-h-[52px] w-full items-center rounded-xl border border-dashed border-neutral-800 px-3 text-sm text-neutral-500">
        Open slot
      </div>
    );
  } else {
    const slotPenalty = showRating ? slotPenaltyFn(entry.player.positions, index) : 0;
    const effectiveRating = entry.player.rating - slotPenalty;
    const hasChemistry = chemistrySlots?.has(index) ?? false;
    const playerCountry = (entry.player as Player & { country?: string }).country;
    const badge =
      category === "international" && playerCountry
        ? countryCode(playerCountry)
        : entry.player.teams[0]
          ? teamAbbrev(entry.player.teams[0])
          : null;

    slot = (
      <div
        className={`flex min-h-[52px] w-full items-center gap-2.5 rounded-xl border px-2.5 py-2 ${
          hasChemistry ? "border-emerald-500/40 bg-emerald-500/5" : "border-neutral-800 bg-[#141414]"
        }`}
      >
        <PlayerSilhouette
          teams={entry.player.teams}
          number={entry.player.number}
          name={entry.player.name}
          className="h-9 w-9"
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <p className="truncate text-sm font-semibold text-white">{entry.player.name}</p>
            {badge && (
              <span
                className={`shrink-0 rounded px-1 py-0.5 text-[9px] font-bold leading-none ${
                  hasChemistry ? "bg-emerald-500/20 text-emerald-400" : "bg-neutral-800 text-neutral-500"
                }`}
              >
                {badge}
              </span>
            )}
          </div>
          <p className="text-xs text-neutral-400">{entry.player.positions.join("/")}</p>
          <TraitChip playerId={entry.player.id} />
        </div>
        {/* Right side: bid + rating info stacked vertically, right-aligned */}
        <div className="flex shrink-0 items-center gap-2">
          <span className="font-mono text-xs text-amber-400">${entry.paid}</span>
          {showRating ? (
            <div className="flex items-center gap-1">
              {slotPenalty > 0 && <span className="text-[10px] font-bold text-red-400">−{slotPenalty}</span>}
              {hasChemistry && chemistryBonus ? (
                <span className="text-[10px] font-bold text-emerald-400">+{chemistryBonus}</span>
              ) : null}
              <span
                className="font-mono text-sm font-bold"
                style={{ color: getTier(slotPenalty > 0 ? effectiveRating : entry.player.rating).color }}
              >
                {slotPenalty > 0 || (hasChemistry && chemistryBonus)
                  ? effectiveRating + (chemistryBonus ?? 0)
                  : entry.player.rating}
              </span>
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <span className="pl-1 text-[11px] font-bold uppercase tracking-wider text-neutral-400">{positionLabel}</span>
      {slot}
    </div>
  );
}
