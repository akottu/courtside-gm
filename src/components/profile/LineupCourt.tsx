import PlayerCard from "@/components/draft/PlayerCard";
import SeatCard from "@/components/draft/SeatCard";
import SeatCourt from "@/components/draft/SeatCourt";
import FranchiseCoachRow from "@/components/franchise/FranchiseCoachRow";
import CourtFloor from "@/components/ui/CourtFloor";
import { playerAdjustments } from "@/domain/draft/adjustments";
import type { FranchiseCoachView } from "@/domain/modes/franchiseCoach";
import { kitKey } from "@/domain/progression/practiceKits";
import { courtSpots, type LineupSeat } from "@/domain/progression/bestLineups";
import { ROSTER_SIZE } from "@/domain/types";
import LineupTradingCard from "./LineupTradingCard";

/** A lineup row, as on a Full GM result. */
function SeatRow({ seat }: { seat: LineupSeat }) {
  return (
    <PlayerCard
      player={seat.player}
      showRating
      yourBid={seat.paid}
      slotIndex={0}
      positionLabel={seat.label}
      penalty={seat.penalty}
      chemistryBonus={seat.chem || undefined}
      note={seat.note}
      size="row"
    />
  );
}

/**
 * One best team on a GM's court (the practice gym's with none of their own). The starters stand at their spots
 * (the point guard at the top of the arc, the wings on the wings, the bigs either side of the rim): as trading
 * cards on a wide screen, as the draft's seat cards (SeatCard) on a phone. Anyone past the fifth (Full GM,
 * Franchise) sits on the bench under it, a Franchise head coach at its head.
 */
export default function LineupCourt({
  court,
  seats,
  coach,
}: {
  court: string | undefined;
  seats: LineupSeat[];
  /** A Franchise team's coach (null: none hired); leave out for other modes. */
  coach?: FranchiseCoachView | null;
}) {
  const starters = seats.slice(0, ROSTER_SIZE);
  const benchSeats = seats.slice(ROSTER_SIZE);
  const bench =
    benchSeats.length > 0 || coach !== undefined ? (
      <div className="grid grid-cols-1 gap-1.5 md:grid-cols-2">
        {coach !== undefined && (
          <div className="md:col-span-2">
            <FranchiseCoachRow coach={coach} />
          </div>
        )}
        {benchSeats.map((s, i) => (
          <SeatRow key={i} seat={s} />
        ))}
      </div>
    ) : undefined;
  // No court of their own: the practice gym's maple, as in the draft (SeatCourt).
  const floor = court ?? kitKey("fog");
  const labels = starters.map((s) => s.label);
  const spots = courtSpots(labels);
  return (
    <>
      <div className="md:hidden">
        <SeatCourt
          court={floor}
          labels={labels}
          bench={bench}
          seats={starters.map((s, i) => (
            <SeatCard
              key={i}
              entry={{ player: s.player, paid: s.paid }}
              label={s.label}
              index={i}
              adjustments={playerAdjustments({ penalty: s.penalty, chemistry: s.chem, extra: s.extra })}
              note={s.note}
            />
          ))}
        />
      </div>
      <div className="hidden md:block">
        <CourtFloor court={floor} className="relative !self-stretch" bench={bench}>
          {starters.map((s, i) => (
            <div
              key={i}
              className="absolute w-[18%] -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${spots[i].x}%`, top: `${spots[i].y}%` }}
            >
              <LineupTradingCard seat={s} />
            </div>
          ))}
        </CourtFloor>
      </div>
    </>
  );
}
