import PlayerCard from "@/components/draft/PlayerCard";
import { designateStars, GM_POSITIONS, gmPenalty, seatGm } from "@/domain/modes/fullGm";
import { fillerRating, type FranchisePlayerView } from "@/domain/modes/franchise";
import type { Player } from "@/domain/types";

/** A Franchise player as a full Player (the fields the roster math reads). */
export const asFranchisePlayer = (p: FranchisePlayerView): Player =>
  ({ ...p, accolades: [], categories: [] }) as unknown as Player;

/**
 * A 13-man Franchise roster as the lineup it will actually play: every claim
 * re-seats it in its best spots (src/domain/modes/fullGm seatGm), shown with
 * the same cards as a game's final lineups. The Star (★) and Co-Stars (☆)
 * are marked, with what was paid for each player; open spots play as
 * minimum contracts.
 */
/** Spots in the first of the two columns: the starters and the 6th man. */
const FIRST_COLUMN = 6;

export default function FranchiseRoster({
  players,
  paid,
  month,
}: {
  players: Player[];
  paid: FranchisePlayerView[];
  /** The Franchise month ("2027-01"), for what an open spot plays as. */
  month?: string;
}) {
  const seated = seatGm(players);
  const stars = designateStars(seated);
  const cost = new Map(paid.map((p) => [p.id, p.paid ?? 0]));
  const spot = (i: number) => {
    const e = seated[i];
    return (
      <li key={e ? e.player.id : `open-${i}`} className="min-w-0">
        {e ? (
          <PlayerCard
            player={e.player}
            showRating
            yourBid={cost.get(e.player.id) ?? 0}
            slotIndex={i}
            positionLabel={GM_POSITIONS[i]}
            penalty={gmPenalty(e.player.positions, i)}
            note={
              i === stars.starIndex
                ? { text: "★", tone: "star" }
                : stars.coStarIndices.includes(i)
                  ? { text: "☆", tone: "costar" }
                  : undefined
            }
            size="row"
          />
        ) : (
          <div className="flex h-full min-h-[52px] items-center gap-2 rounded-xl border-2 border-dashed border-neutral-800 px-3 text-xs">
            <span className="w-8 shrink-0 font-mono font-bold text-neutral-600">{GM_POSITIONS[i]}</span>
            <span className="min-w-0 flex-1 truncate italic text-neutral-600">Open · minimum contract</span>
            <span className="font-mono text-sm font-bold text-neutral-600">{fillerRating(month)}</span>
          </div>
        )}
      </li>
    );
  };
  const slots = seated.map((_, i) => i);
  // Two columns on wide screens: the five starters and the 6th man, then the other seven.
  return (
    <div className="grid min-w-0 grid-cols-1 gap-1.5 md:grid-cols-2 md:items-start">
      <ul className="flex min-w-0 flex-col gap-1.5">{slots.slice(0, FIRST_COLUMN).map(spot)}</ul>
      <ul className="flex min-w-0 flex-col gap-1.5">{slots.slice(FIRST_COLUMN).map(spot)}</ul>
    </div>
  );
}
