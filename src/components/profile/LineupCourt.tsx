import type { ReactNode } from "react";
import PlayerCard from "@/components/draft/PlayerCard";
import FranchiseCoachRow from "@/components/franchise/FranchiseCoachRow";
import CourtFloor from "@/components/ui/CourtFloor";
import type { FranchiseCoachView } from "@/domain/modes/franchiseCoach";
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
 * One best team on a GM's court. On a wide screen the starters stand at their
 * spots as trading cards (the point guard at the top of the arc, the wings on
 * the wings, the bigs either side of the rim); on a phone, or with no court,
 * they're rows on the floor. Anyone past the fifth (Full GM, Franchise) sits on
 * the bench under it, a Franchise head coach at its head.
 */
export default function LineupCourt({
  court,
  initials,
  seats,
  coach,
}: {
  court: string | undefined;
  initials: string;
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
  const rows: ReactNode = (
    <CourtFloor court={court} initials={initials} className="flex flex-col gap-1.5" bench={bench}>
      {starters.map((s, i) => (
        <SeatRow key={i} seat={s} />
      ))}
    </CourtFloor>
  );
  if (!court) return rows;
  const spots = courtSpots(starters.map((s) => s.label));
  return (
    <>
      <div className="md:hidden">{rows}</div>
      <div className="hidden md:block">
        <CourtFloor court={court} initials={initials} className="relative !self-stretch" bench={bench}>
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
