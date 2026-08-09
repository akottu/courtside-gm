import { penaltyForSlot } from "@/lib/positionPenalty";
import { getTier } from "@/lib/tiers";
import { ROSTER_POSITIONS } from "@/lib/types";
import type { Player } from "@/lib/types";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

interface PlayerCardProps {
  player: Player;
  showRating?: boolean;
  yourBid?: number;
  opponentBid?: number;
  slotIndex?: number;
  size?: "lg" | "md";
  className?: string;
}

export default function PlayerCard({
  player,
  showRating = false,
  yourBid,
  opponentBid,
  slotIndex,
  size = "lg",
  className = "",
}: PlayerCardProps) {
  const isLg = size === "lg";
  const tier = getTier(player.rating);
  const hasSlot = showRating && slotIndex !== undefined;
  const penalty = hasSlot ? penaltyForSlot(player.positions, slotIndex as number) : 0;
  const effectiveRating = Math.max(0, player.rating - penalty);
  const assignedPosition = hasSlot ? ROSTER_POSITIONS[slotIndex as number] : null;

  const borderStyle = showRating
    ? { borderColor: tier.color, boxShadow: `0 0 20px -4px ${tier.color}80` }
    : undefined;

  return (
    <div
      className={`relative rounded-2xl border-2 bg-gradient-to-b from-neutral-900 to-neutral-950 ${
        showRating ? "" : "border-neutral-800"
      } ${isLg ? "p-6" : "p-3"} ${showRating ? "pt-8 pb-8" : ""} ${className}`}
      style={borderStyle}
    >
      {assignedPosition && (
        <div className="absolute left-3 top-3 rounded-full bg-black/70 px-2.5 py-1 text-xs font-bold text-white border border-neutral-500/40">
          {assignedPosition}
        </div>
      )}

      {showRating && (
        <div
          className={`absolute right-3 top-3 whitespace-nowrap rounded-full bg-black/70 font-bold border ${
            penalty > 0
              ? "px-2 py-1 text-[10px] text-red-400 border-red-400/40"
              : "px-2.5 py-1 text-xs text-amber-400 border-amber-400/40"
          }`}
        >
          {penalty > 0 ? `${player.rating} → ${effectiveRating} (-${penalty})` : player.rating}
        </div>
      )}

      {yourBid !== undefined && (
        <div className="absolute left-3 bottom-3 rounded-full bg-black/70 px-2.5 py-1 text-xs font-bold text-emerald-400 border border-emerald-400/40">
          ${yourBid}
        </div>
      )}

      {opponentBid !== undefined && (
        <div className="absolute right-3 bottom-3 rounded-full bg-black/70 px-2.5 py-1 text-xs font-bold text-sky-400 border border-sky-400/40">
          ${opponentBid}
        </div>
      )}

      <div className="flex flex-col items-center text-center gap-3">
        <div
          className={`flex items-center justify-center rounded-full bg-gradient-to-br from-neutral-700 to-neutral-900 border border-neutral-600 font-bold text-neutral-300 ${
            isLg ? "h-24 w-24 text-2xl" : "h-12 w-12 text-sm"
          }`}
        >
          {initials(player.name)}
        </div>

        <div>
          <h3 className={`font-bold text-white ${isLg ? "text-xl" : "text-sm"}`}>{player.name}</h3>
          <p className={`text-neutral-400 ${isLg ? "text-sm" : "text-xs"}`}>
            {player.positions.join("/")} &middot; {player.era}
          </p>
        </div>

        {isLg && (
          <div className="flex flex-wrap justify-center gap-1.5">
            {player.accolades.map((a) => (
              <span
                key={a}
                className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-300"
              >
                {a}
              </span>
            ))}
          </div>
        )}

        {isLg && showRating && (
          <p className="text-[11px] uppercase tracking-wide" style={{ color: tier.color }}>
            {tier.name} Tier
          </p>
        )}
      </div>
    </div>
  );
}
