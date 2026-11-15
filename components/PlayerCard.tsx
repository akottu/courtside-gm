import PlayerSilhouette from "@/components/PlayerSilhouette";
import { penaltyForSlot } from "@/lib/positionPenalty";
import { getTier } from "@/lib/tiers";
import { ROSTER_POSITIONS } from "@/lib/types";
import type { Player } from "@/lib/types";

interface PlayerCardProps {
  player: Player;
  showRating?: boolean;
  yourBid?: number;
  opponentBid?: number;
  // Free end-of-draft transfer: nobody bid, so both chips read "–".
  autoAssigned?: boolean;
  /** Passed in the round that settled this player: the chip says "Pass". */
  youPassed?: boolean;
  opponentPassed?: boolean;
  slotIndex?: number;
  /** Chemistry bonus this player receives (e.g. 1.0, 1.5). */
  chemistryBonus?: number;
  size?: "lg" | "md" | "row";
  className?: string;
}

export default function PlayerCard({
  player,
  showRating = false,
  yourBid,
  opponentBid,
  autoAssigned = false,
  youPassed = false,
  opponentPassed = false,
  slotIndex,
  chemistryBonus,
  size = "lg",
  className = "",
}: PlayerCardProps) {
  const tier = getTier(player.rating);
  const hasSlot = showRating && slotIndex !== undefined;
  const penalty = hasSlot ? penaltyForSlot(player.positions, slotIndex as number) : 0;
  const effectiveRating = Math.max(0, player.rating - penalty);
  const assignedPosition = hasSlot ? ROSTER_POSITIONS[slotIndex as number] : null;

  // ── Compact horizontal row (for results page) ──────────────────────
  if (size === "row") {
    const borderStyle = showRating
      ? { borderColor: tier.color, boxShadow: `0 0 12px -4px ${tier.color}60` }
      : undefined;

    return (
      <div
        className={`flex min-w-0 items-center gap-2 rounded-xl border-2 bg-gradient-to-r from-neutral-900 to-neutral-950 px-2 py-2 ${
          showRating ? "" : "border-neutral-800"
        } ${className}`}
        style={borderStyle}
      >
        {/* Position badge */}
        {assignedPosition && (
          <span className="w-7 shrink-0 text-center text-[11px] font-bold text-neutral-400">
            {assignedPosition}
          </span>
        )}

        {/* Jersey */}
        <PlayerSilhouette
          teams={player.teams}
          number={player.number}
          name={player.name}
          className="h-9 w-9"
        />

        {/* Name + info */}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold leading-tight text-white">{player.name}</p>
          <p className="truncate text-[10px] leading-tight text-neutral-500">
            {player.positions.join("/")} &middot; {player.era}
          </p>
        </div>

        {/* Bid (if present) + Rating + penalty + chemistry */}
        {showRating && (
          <div className="flex shrink-0 items-center">
            {yourBid !== undefined && (
              <span className="w-7 text-right font-mono text-[11px] font-bold text-amber-400">${yourBid}</span>
            )}
            <span
              className="w-8 text-right text-sm font-extrabold"
              style={{ color: tier.color }}
            >
              {player.rating}
            </span>
            <span className={`w-6 text-right text-[11px] font-bold ${penalty > 0 ? "text-red-400" : "hidden sm:inline text-red-400/20"}`}>
              {penalty > 0 ? `-${penalty}` : "-0"}
            </span>
            <span className={`w-6 text-right text-[11px] font-bold ${(chemistryBonus ?? 0) > 0 ? "text-emerald-400" : "hidden sm:inline text-emerald-400/20"}`}>
              +{chemistryBonus ?? 0}
            </span>
          </div>
        )}
      </div>
    );
  }

  // ── Compact horizontal card (md) — jersey left, info middle, rating right ──
  if (size === "md") {
    const borderStyle = showRating
      ? { borderColor: tier.color, boxShadow: `0 0 16px -4px ${tier.color}60` }
      : undefined;

    return (
      <div
        className={`flex items-center gap-3 rounded-2xl border-2 bg-gradient-to-r from-neutral-900 to-neutral-950 p-3 ${
          showRating ? "" : "border-neutral-800"
        } ${className}`}
        style={borderStyle}
      >
        {/* Jersey — full height left column */}
        <PlayerSilhouette
          teams={player.teams}
          number={player.number}
          name={player.name}
          className="h-16 w-16 shrink-0"
        />

        {/* Name + position/era + accolades */}
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-bold leading-tight text-white">{player.name}</h3>
          <p className="text-xs leading-snug text-neutral-400">
            {player.positions.join("/")} &middot; {player.era}
          </p>
          {player.accolades.length > 0 && (
            <div className="mt-1 flex flex-wrap gap-1">
              {player.accolades.map((a) => (
                <span
                  key={a}
                  className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-300"
                >
                  {a}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Rating */}
        {showRating && (
          <div className="flex shrink-0 flex-col items-center">
            <span
              className="text-2xl font-extrabold"
              style={{ color: tier.color }}
            >
              {player.rating}
            </span>
            <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: tier.color }}>
              {tier.name}
            </span>
          </div>
        )}
      </div>
    );
  }

  // ── Full card layout (lg) ─────────────────────────────────────────
  const borderStyle = showRating
    ? { borderColor: tier.color, boxShadow: `0 0 20px -4px ${tier.color}80` }
    : undefined;

  const chip = "rounded-full bg-black/70 px-2.5 py-1 text-xs font-bold border whitespace-nowrap";
  const hasTop = Boolean(assignedPosition) || showRating;
  const hasBids = yourBid !== undefined || opponentBid !== undefined;

  return (
    <div
      className={`relative flex flex-col gap-2 rounded-2xl border-2 bg-gradient-to-b from-neutral-900 to-neutral-950 ${
        showRating ? "" : "border-neutral-800"
      } p-6 ${className}`}
      style={borderStyle}
    >
      {hasTop && (
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          {assignedPosition ? (
            <span className={`${chip} border-neutral-500/40 text-white`}>{assignedPosition}</span>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-1">
            {showRating && chemistryBonus ? (
              <span className={`${chip} border-emerald-400/40 text-emerald-400`}>+{chemistryBonus}</span>
            ) : null}
            {showRating && (
              <span
                className={`${chip} ${
                  penalty > 0 ? "border-red-400/40 px-2 text-[11px] text-red-400" : "border-amber-400/40 text-amber-400"
                }`}
              >
                {penalty > 0 ? `${player.rating} → ${effectiveRating} (-${penalty})` : player.rating}
              </span>
            )}
          </div>
        </div>
      )}

      <div className="flex flex-col items-center gap-3 text-center">
        <PlayerSilhouette
          teams={player.teams}
          number={player.number}
          name={player.name}
          className="h-24 w-24"
        />

        <div className="min-w-0 max-w-full">
          <h3 className="text-xl font-bold text-white">{player.name}</h3>
          <p className="text-sm text-neutral-400">
            {player.positions.join("/")} &middot; {player.era}
          </p>
        </div>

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

        {showRating && (
          <p className="text-[11px] uppercase tracking-wide" style={{ color: tier.color }}>
            {tier.name} Tier
          </p>
        )}
      </div>

      {hasBids && (
        <div className="flex items-center justify-between gap-1.5">
          {yourBid !== undefined ? (
            <span className={`${chip} border-emerald-400/40 text-emerald-400`} title={autoAssigned ? "Assigned automatically — no bids" : "Your bid"}>
              {autoAssigned ? "–" : youPassed ? "Pass" : `$${yourBid}`}
            </span>
          ) : (
            <span />
          )}
          {opponentBid !== undefined && (
            <span className={`${chip} border-sky-400/40 text-sky-400`} title={autoAssigned ? "Assigned automatically — no bids" : "Opponent's bid"}>
              {autoAssigned ? "–" : opponentPassed ? "Pass" : `$${opponentBid}`}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
