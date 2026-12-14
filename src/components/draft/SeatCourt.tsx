import type { ReactNode } from "react";
import CourtFloor from "@/components/ui/CourtFloor";
import { courtSpots } from "@/domain/progression/bestLineups";
import { kitKey } from "@/domain/progression/practiceKits";

/** The court a GM with none of their own plays on: the practice gym's plain maple. */
const GYM = kitKey("fog");

/**
 * A lineup standing on the court: each starter's card (SeatCard) at his spot (the point guard at the top of the
 * arc, the wings on the wings, the bigs either side of the rim: courtSpots), anyone past the starters on the bench
 * under it. `labels` are the starters' positions, in seat order.
 */
export default function SeatCourt({
  court,
  labels,
  seats,
  bench,
  below,
}: {
  court: string | undefined;
  labels: readonly string[];
  /** The starters' cards, in seat order. */
  seats: ReactNode[];
  /** Rows on the bench (Full GM's 6th man on). */
  bench?: ReactNode;
  /** Under the court, off the bench (Package Deal's sixth, who'd be cut). */
  below?: ReactNode;
}) {
  const spots = courtSpots(labels);
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <CourtFloor court={court ?? GYM} className="relative !self-stretch" bench={bench}>
        {seats.map((seat, i) => (
          <div
            key={i}
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${spots[i].x}%`, top: `${spots[i].y}%` }}
          >
            {seat}
          </div>
        ))}
      </CourtFloor>
      {below}
    </div>
  );
}
