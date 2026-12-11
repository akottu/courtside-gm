import PlayerCard from "@/components/draft/PlayerCard";
import { designateStars, GM_POSITIONS, gmImpact, gmPenalty, seatGm } from "@/domain/modes/fullGm";
import { coachById, liftedSeats, type FranchiseCoachView } from "@/domain/modes/franchiseCoach";
import FranchiseCoachRow from "./FranchiseCoachRow";
import { fillerRating, type FranchisePlayerView } from "@/domain/modes/franchise";
import type { Player } from "@/domain/types";

/** A Franchise player as a full Player (the fields the roster math reads). */
export const asFranchisePlayer = (p: FranchisePlayerView): Player =>
  ({ ...p, accolades: [], categories: [] }) as unknown as Player;

/**
 * A 13-man Franchise roster as the lineup it will actually play: every claim
 * re-seats it in its best spots (src/domain/modes/fullGm seatGm), shown with
 * the same cards as a game's final lineups, each spot with its weight in the
 * power (the Star ⭐ ×2, Co-Stars 🌟 ×1.5) and what was paid for each
 * player; open spots play as minimum contracts.
 */
/** Spots in the first of the two columns: the starters and the 6th man. */
const FIRST_COLUMN = 6;

export default function FranchiseRoster({
  players,
  paid,
  coach,
  month,
  oneColumn = false,
}: {
  players: Player[];
  paid: FranchisePlayerView[];
  /** The head coach, shown above the roster; the spots his style lifts say so. */
  coach?: FranchiseCoachView | null;
  /** All 13 spots in one column, for a roster shown beside another. */
  oneColumn?: boolean;
  /** The Franchise month ("2027-01"), for what an open spot plays as. */
  month?: string;
}) {
  const seated = seatGm(players);
  const stars = designateStars(seated);
  const hired = coachById(coach?.id);
  const lifted = new Set(hired ? liftedSeats(hired.style, seated) : []);
  const cost = new Map(paid.map((p) => [p.id, p.paid ?? 0]));
  // Each spot's weight in the power, as on a Full GM result: the Star ×2, Co-Stars ×1.5.
  const impactNote = (i: number): { text: string; tone: "star" | "costar" | "plain" | "dim" } => {
    const { multiplier, role } = gmImpact(i, stars);
    return {
      text: `${role === "star" ? "⭐ " : role === "costar" ? "🌟 " : ""}×${+multiplier.toFixed(2)}${lifted.has(i) && coach ? ` · +${coach.boost} coach` : ""}`,
      tone: role === "star" ? "star" : role === "costar" ? "costar" : multiplier >= 0.6 ? "plain" : "dim",
    };
  };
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
            note={impactNote(i)}
            size="row"
          />
        ) : (
          <div className="flex h-full min-h-[52px] items-center gap-2 rounded-xl border-2 border-dashed border-neutral-800 px-3 text-xs">
            <span className="w-8 shrink-0 font-mono font-bold text-neutral-600">{GM_POSITIONS[i]}</span>
            <span className="min-w-0 flex-1 truncate italic text-neutral-600">Open · minimum contract</span>
            <span className="font-mono text-2xs text-neutral-600">×{+gmImpact(i, stars).multiplier.toFixed(2)}</span>
            <span className="font-mono text-sm font-bold text-neutral-600">{fillerRating(month)}</span>
          </div>
        )}
      </li>
    );
  };
  const slots = seated.map((_, i) => i);
  // Two columns on wide screens: the five starters and the 6th man, then the other seven.
  return (
    <div className={`grid min-w-0 grid-cols-1 gap-1.5 md:items-start ${oneColumn ? "" : "md:grid-cols-2"}`}>
      {coach !== undefined && (
        <div className={oneColumn ? "" : "md:col-span-2"}>
          <FranchiseCoachRow coach={coach} />
        </div>
      )}
      <ul className="flex min-w-0 flex-col gap-1.5">{slots.slice(0, FIRST_COLUMN).map(spot)}</ul>
      <ul className="flex min-w-0 flex-col gap-1.5">{slots.slice(FIRST_COLUMN).map(spot)}</ul>
    </div>
  );
}
