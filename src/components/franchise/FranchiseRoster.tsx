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
  return (
    // Down the columns on wide screens: the starters and first bench spots, then the rest.
    <ul className="grid min-w-0 grid-cols-1 gap-1.5 md:grid-flow-col md:grid-cols-2 md:grid-rows-7">
      {seated.map((e, i) => (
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
      ))}
    </ul>
  );
}
