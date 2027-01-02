"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import { useId } from "react";
import Modal from "@/components/ui/Modal";
import NetAdjustment from "@/components/ui/NetAdjustment";
import PlayerSilhouette from "@/components/ui/PlayerSilhouette";
import TierRating from "@/components/ui/TierRating";
import { TraitNote } from "@/components/ui/TraitChip";
import { tierBorder } from "@/components/ui/tierStyle";
import type { Adjustment } from "@/domain/draft/adjustments";
import { kitSeason } from "@/domain/players/jerseyEras";
import { colorsForPlayer } from "@/domain/players/teamColors";
import { jerseyNumber, playerLine, type RosterEntry } from "@/domain/types";
import NoteChip, { type PlayerNote } from "./NoteChip";
import Accolades from "@/components/draft/Accolades";
import { usePlayerHonours } from "@/hooks/usePlayerHonours";

// The card's fill inside its metal border (as PlayerCard's full card).
const CARD_FILL = "linear-gradient(to bottom, #171717, #0a0a0a)";
// The slice of court in the window: boards of two woods.
const WOOD = "repeating-linear-gradient(90deg, #6b4f2e 0 18px, #5f4527 18px 36px)";

/**
 * A seat card blown up (tap a SeatCard): the same player as a trading card, every one the same size whoever he is.
 * A window at the top shows his jersey on a slice of court in his team's colors, with his rating and position in a
 * shield in its top-left corner (his weight, ×2 for the Star, at its foot; the net of his adjustments, tap it for
 * which, on its top-right corner)
 * and his price in the other. A nameplate under the window holds his name, position, season or era and team; then
 * any note, his accolades and X-Factor. A tap anywhere on it, outside it, or Escape shrinks it back.
 */
export default function SeatCardZoom({
  entry,
  label,
  adjustments,
  noPrice,
  showRating,
  note,
  onClose,
}: {
  entry: Pick<RosterEntry, "player" | "paid">;
  label: string;
  adjustments: Adjustment[];
  noPrice: boolean;
  showRating: boolean;
  note?: PlayerNote;
  onClose: () => void;
}) {
  const p = entry.player;
  // His accolades, looked up if he came without them (a Franchise roster).
  const honoured = usePlayerHonours(p);
  const titleId = useId();
  const border = showRating ? tierBorder(p.rating, CARD_FILL, true) : null;
  const team = colorsForPlayer(p.teams);
  // His weight in the lineup (the Star's ×2, a Co-Star's ×1.5, ×1), from a weight note: at the foot of the shield.
  const weight = note?.text.match(/×\s*[\d.]+/)?.[0].replace(/\s/g, "") ?? null;
  return (
    <Modal labelledBy={titleId} onClose={onClose} focusFirst={false} className="!w-fit !max-w-none">
      <div
        onClick={onClose}
        className={`relative flex h-[28rem] w-72 cursor-zoom-out flex-col items-center overflow-hidden rounded-3xl border-2 bg-gradient-to-b from-neutral-900 to-neutral-950 px-3.5 pt-3.5 text-center ${
          border ? border.className : "border-neutral-700"
        }`}
        style={border?.style}
      >
        {/* The window: his jersey on a slice of court, in his team's colors. */}
        <div
          className="relative h-52 w-full shrink-0 overflow-hidden rounded-2xl shadow-[inset_0_0_0_2px_rgb(255_255_255/0.2)]"
          style={{ backgroundImage: `linear-gradient(160deg, ${team.primary}, ${team.secondary} 120%)` }}
        >
          <div aria-hidden className="absolute inset-x-0 bottom-0 h-16 opacity-90" style={{ backgroundImage: WOOD }} />
          <div className="absolute bottom-5 left-1/2 -translate-x-1/2 drop-shadow-[0_6px_8px_rgba(0,0,0,0.55)]">
            <PlayerSilhouette
              teams={p.teams}
              season={kitSeason(p)}
              number={jerseyNumber(p)}
              name={p.name}
              className="h-32 w-32"
            />
          </div>
          <div className="absolute left-2.5 top-2.5">
            <div
              className={`flex w-16 flex-col items-center bg-neutral-950 pt-1 [clip-path:polygon(0_0,100%_0,100%_78%,50%_100%,0_78%)] ${weight ? "h-[6.25rem]" : "h-[4.75rem]"}`}
            >
              {showRating ? (
                <TierRating rating={p.rating} shown={p.rating} shine className="font-rating text-[38px] leading-none" />
              ) : (
                <span className="font-rating text-[38px] leading-none text-neutral-500">?</span>
              )}
              <span className="font-badge text-sm font-bold text-white">{label}</span>
              {weight && (
                <span
                  className={`font-bignum text-lg font-bold leading-tight ${note?.tone === "star" || note?.tone === "costar" ? "text-brand-400" : "text-neutral-300"}`}
                >
                  {weight}
                </span>
              )}
            </div>
            {showRating && adjustments.length > 0 && (
              // Its own tap: the breakdown, not shrinking the card.
              <span
                onClick={(e) => e.stopPropagation()}
                className="absolute -right-3 -top-1.5 rounded-md bg-black/85 px-1 py-0.5 leading-none"
              >
                <NetAdjustment items={adjustments} face="font-rating" className="text-lg leading-none" />
              </span>
            )}
          </div>
          {!noPrice && (
            <span className="absolute right-2.5 top-2.5 rounded-lg bg-black/70 px-2 py-1 font-money text-base text-brand-400">
              ${entry.paid}
            </span>
          )}
        </div>
        <div className="relative -mt-3.5 w-full rounded-xl border border-white/15 bg-neutral-950 px-2 py-1.5">
          <h2 id={titleId} className="truncate font-player text-2xl leading-tight text-white">
            {p.name}
          </h2>
          <p className="text-sm text-neutral-400">{playerLine(p)}</p>
        </div>
        {note && !weight && (
          <span className="mt-2">
            <NoteChip note={note} />
          </span>
        )}
        <Accolades player={honoured} size="md" center className="mt-2.5 max-h-20 overflow-hidden" />
        <TraitNote playerId={p.id} className="mt-2.5 w-full text-left" />
        <Eyebrow size="xs" className="mt-auto pb-3 pt-2 text-neutral-600">
          Tap to shrink
        </Eyebrow>
      </div>
    </Modal>
  );
}
