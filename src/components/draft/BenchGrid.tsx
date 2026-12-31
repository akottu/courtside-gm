import { Children, type ReactNode } from "react";

/**
 * The bench as cards (SeatCard with `fill`), four to a row: room above each row for the cards' corner chips. Full
 * GM's and the Franchise's 6th to 13th players.
 */
export default function BenchGrid({ children }: { children: ReactNode }) {
  return (
    <ul className="grid min-w-0 grid-cols-4 gap-x-3 gap-y-5 px-1.5 pb-2 pt-3" aria-label="Bench">
      {Children.map(children, (card) => (
        <li className="min-w-0">{card}</li>
      ))}
    </ul>
  );
}
