import NoteChip, { type PlayerNote } from "./NoteChip";
import PlayerSilhouette from "@/components/ui/PlayerSilhouette";
import { IconText } from "@/components/ui/Icon";
import TraitChip, { TraitNote } from "@/components/ui/TraitChip";
import { playerAdjustments, type Adjustment } from "@/domain/draft/adjustments";
import { penaltyForSlot } from "@/domain/draft/positionPenalty";
import NetAdjustment from "@/components/ui/NetAdjustment";
import { tierBorder, tierRing, tierText } from "@/components/ui/tierStyle";
import { playerLine, ROSTER_POSITIONS, jerseyNumber } from "@/domain/types";
import type { Player } from "@/domain/types";
import { kitSeason } from "@/domain/players/jerseyEras";
import Accolades from "@/components/draft/Accolades";

// The card backgrounds (neutral-900 to neutral-950), drawn inside the metal border.
const ROW_FILL = "linear-gradient(to right, #171717, #0a0a0a)";
const CARD_FILL = "linear-gradient(to bottom, #171717, #0a0a0a)";
// On a court (CourtFloor marks it `on-court`), rows and compact cards go see-through: the inline metal
// border and fill give way to a dark glass, and the metal is drawn as its own ring (tierRing).
const ON_COURT = "relative [.on-court_&]:!bg-none [.on-court_&]:!bg-panel-deep/55 [.on-court_&]:backdrop-blur-sm";
const ringClass = (cls: string) => `${cls} hidden [.on-court_&]:block`;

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
  /** Override the slot's position label (e.g. "G" in Blacktop). */
  positionLabel?: string;
  /** Override the position penalty for modes with their own slot rules. */
  penalty?: number;
  /** Chemistry bonus this player receives (e.g. 1, 2). */
  chemistryBonus?: number;
  /** The mode's own adjustments, after out of position and chemistry (Franchise's coach). */
  extraAdjustments?: Adjustment[];
  /** A small chip after the name on result rows (Full GM's ×2 star, ×0.8 bench…). */
  note?: PlayerNote;
  /** Rows: the adjustments column, their net (off where nothing applies, as on the home card's starters). */
  adjustments?: boolean;
  size?: "lg" | "md" | "row";
  className?: string;
}

export default function PlayerCard({
  player,
  showRating = true,
  yourBid,
  opponentBid,
  autoAssigned = false,
  youPassed = false,
  opponentPassed = false,
  slotIndex,
  positionLabel,
  penalty: penaltyOverride,
  chemistryBonus,
  extraAdjustments,
  note,
  adjustments = true,
  size = "lg",
  className = "",
}: PlayerCardProps) {
  const ratingText = tierText(player.rating, size !== "row");
  const hasSlot = showRating && slotIndex !== undefined;
  const penalty = !hasSlot ? 0 : (penaltyOverride ?? penaltyForSlot(player.positions, slotIndex as number));
  const effectiveRating = Math.max(0, player.rating - penalty);
  const items = showRating ? playerAdjustments({ penalty, chemistry: chemistryBonus, extra: extraAdjustments }) : [];
  const assignedPosition = hasSlot ? (positionLabel ?? ROSTER_POSITIONS[slotIndex as number]) : null;

  // ── Compact horizontal row (for results page) ──────────────────────
  if (size === "row") {
    const border = showRating ? tierBorder(player.rating, ROW_FILL) : null;
    const ring = showRating ? tierRing(player.rating) : null;

    return (
      <div
        className={`flex min-w-0 items-center gap-1.5 rounded-xl border-2 bg-gradient-to-r from-neutral-900 to-neutral-950 px-1.5 py-1.5 ${ON_COURT} ${
          border ? border.className : "border-line"
        } ${className}`}
        style={border?.style}
      >
        {ring && <span aria-hidden className={ringClass(ring.className)} style={ring.style} />}
        {/* Position badge */}
        {assignedPosition && (
          <span className="w-6 shrink-0 text-center font-badge text-3xs font-bold text-ink-muted">
            {assignedPosition}
          </span>
        )}

        {/* Jersey */}
        <PlayerSilhouette
          teams={player.teams}
          season={kitSeason(player)}
          number={jerseyNumber(player)}
          name={player.name}
          className="h-8 w-8 shrink-0"
        />

        {/* Name + info */}
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-1.5">
            <p className="font-player truncate text-[13px] font-bold leading-tight text-ink">{player.name}</p>
            {note && <NoteChip note={note} />}
          </div>
          <p className="truncate text-3xs leading-tight text-ink-faint">{playerLine(player)}</p>
          <TraitChip playerId={player.id} />
        </div>

        {/* Bid (if present) + Rating + the net of his adjustments */}
        {showRating && (
          <div className="flex shrink-0 items-center gap-1 sm:gap-2.5">
            {yourBid !== undefined && (
              <span className="font-money w-7 text-right text-3xs font-bold text-accent sm:w-8 sm:text-2xs">
                ${yourBid}
              </span>
            )}
            <span
              className={`w-7 text-right font-rating text-[13px] font-extrabold sm:w-8 sm:text-sm ${ratingText.className}`}
              style={ratingText.style}
            >
              {player.rating}
            </span>
            {adjustments && <NetAdjustment items={items} className="w-8 text-3xs sm:w-9 sm:text-2xs" />}
          </div>
        )}
      </div>
    );
  }

  // ── Compact horizontal card (md) — jersey left, info middle, rating right ──
  if (size === "md") {
    const border = showRating ? tierBorder(player.rating, ROW_FILL, true) : null;
    const ring = showRating ? tierRing(player.rating, true) : null;

    return (
      <div
        className={`w-full max-w-md rounded-2xl border-2 bg-gradient-to-r from-neutral-900 to-neutral-950 p-3 ${ON_COURT} ${
          border ? border.className : "border-line"
        } ${className}`}
        style={border?.style}
      >
        {ring && <span aria-hidden className={ringClass(ring.className)} style={ring.style} />}
        <div className="flex items-center gap-3">
          {/* Jersey — full height left column */}
          <PlayerSilhouette
            teams={player.teams}
            season={kitSeason(player)}
            number={jerseyNumber(player)}
            name={player.name}
            className="h-16 w-16 shrink-0"
          />

          {/* Name + position/era + accolades */}
          <div className="min-w-0 flex-1">
            <h3 className="truncate font-bigname text-xl font-semibold uppercase leading-none tracking-wide text-ink">
              {player.name}
            </h3>
            <p className="text-xs leading-snug text-ink-muted">{playerLine(player)}</p>
            <Accolades player={player} size="sm" fixed className="mt-1" />
          </div>

          {/* Rating */}
          {showRating && (
            <div className="flex shrink-0 flex-col items-center">
              {/* As tall as the jersey beside it: Teko's digits are 0.64em tall, so 78px makes them about 50px, the
                  jersey's drawn height in its 64px box, and leading 0.66 makes the box about as tall as the digits.
                  The metal is a background clipped to the text, and a background only paints the box, so the box
                  gets 0.12em more above and below (padding) for the digits' tops, taken back with a negative margin
                  so nothing moves. */}
              <span
                className={`-my-[0.12em] py-[0.12em] font-bigrating text-[68px] leading-[0.66] ${ratingText.className}`}
                style={ratingText.style}
              >
                {player.rating}
              </span>
            </div>
          )}
        </div>
        {/* X-Factor: across the bottom of the card, so it never squeezes the name or rating. */}
        <TraitNote playerId={player.id} className="mt-2.5" />
      </div>
    );
  }

  // ── Full card layout (lg) ─────────────────────────────────────────
  const border = showRating ? tierBorder(player.rating, CARD_FILL, true) : null;

  const chip = "rounded-full bg-black/70 px-2.5 py-1 text-xs font-bold border whitespace-nowrap";
  const hasTop = Boolean(assignedPosition) || showRating;
  const hasBids = yourBid !== undefined || opponentBid !== undefined;

  return (
    <div
      className={`relative flex w-full max-w-sm flex-col gap-2 rounded-2xl border-2 bg-gradient-to-b from-neutral-900 to-neutral-950 ${
        border ? border.className : "border-line"
      } p-6 ${className}`}
      style={border?.style}
    >
      {hasTop && (
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          {assignedPosition ? (
            <span className={`${chip} border-line-loud/40 font-badge text-ink`}>{assignedPosition}</span>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-1">
            {showRating && items.length > 0 ? (
              <span className={`${chip} border-line-bold/60`}>
                <NetAdjustment items={items} />
              </span>
            ) : null}
            {showRating && (
              <span
                className={`${chip} ${
                  penalty > 0
                    ? "border-danger-line-bright/40 px-2 text-2xs text-danger"
                    : "border-accent-line-bright/40 text-accent"
                }`}
              >
                {penalty > 0 ? (
                  <IconText text={`${player.rating} → ${effectiveRating} (-${penalty})`} />
                ) : (
                  <span className={ratingText.className} style={ratingText.style}>
                    {player.rating}
                  </span>
                )}
              </span>
            )}
          </div>
        </div>
      )}

      <div className="flex flex-col items-center gap-3 text-center">
        <PlayerSilhouette
          teams={player.teams}
          season={kitSeason(player)}
          number={jerseyNumber(player)}
          name={player.name}
          className="h-24 w-24"
        />

        <div className="min-w-0 max-w-full">
          <h3 className="font-player text-xl font-bold text-ink">{player.name}</h3>
          <p className="text-sm text-ink-muted">{playerLine(player)}</p>
        </div>

        <Accolades player={player} size="lg" center />
      </div>

      {hasBids && (
        <div className="flex items-center justify-between gap-1.5">
          {yourBid !== undefined ? (
            <span
              className={`${chip} border-success-line-bright/40 font-money text-success`}
              title={autoAssigned ? "Assigned automatically — no bids" : "Your bid"}
            >
              {autoAssigned ? "–" : youPassed ? "Pass" : `$${yourBid}`}
            </span>
          ) : (
            <span />
          )}
          {opponentBid !== undefined && (
            <span
              className={`${chip} border-sky-400/40 font-money text-sky-400`}
              title={autoAssigned ? "Assigned automatically — no bids" : "Opponent's bid"}
            >
              {autoAssigned ? "–" : opponentPassed ? "Pass" : `$${opponentBid}`}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
