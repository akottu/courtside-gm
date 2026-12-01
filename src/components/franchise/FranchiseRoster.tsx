import { designateStars, GM_POSITIONS, seatGm } from "@/domain/modes/fullGm";
import type { FranchisePlayerView } from "@/domain/modes/franchise";
import type { Player } from "@/domain/types";

/** A Franchise player as a full Player (the fields the roster math reads). */
export const asFranchisePlayer = (p: FranchisePlayerView): Player =>
  ({ ...p, accolades: [], categories: [] }) as unknown as Player;

/**
 * A 13-man Franchise roster seated by position, with the Star (★), Co-Stars
 * (☆) and what was paid for each player; open spots play as minimum contracts.
 */
export default function FranchiseRoster({ players, paid }: { players: Player[]; paid: FranchisePlayerView[] }) {
  const seated = seatGm(players);
  const stars = designateStars(seated);
  const cost = new Map(paid.map((p) => [p.id, p.paid ?? 0]));
  return (
    <ul className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
      {seated.map((e, i) =>
        e ? (
          <li key={e.player.id} className="flex min-h-7 items-center gap-2 text-xs">
            <span className="w-9 shrink-0 font-mono text-neutral-500">{GM_POSITIONS[i]}</span>
            <span className="min-w-0 flex-1 truncate text-neutral-200">
              {e.player.name}
              {i === stars.starIndex && <span className="ml-1 text-brand-400">★</span>}
              {stars.coStarIndices.includes(i) && <span className="ml-1 text-sky-300">☆</span>}
            </span>
            <span className="font-mono text-neutral-400">{e.player.rating}</span>
            <span className="w-8 text-right font-mono text-neutral-500">${cost.get(e.player.id) ?? 0}</span>
          </li>
        ) : (
          // An open spot plays as a minimum contract until it's filled.
          <li key={`open-${i}`} className="flex min-h-7 items-center gap-2 text-xs">
            <span className="w-9 shrink-0 font-mono text-neutral-600">{GM_POSITIONS[i]}</span>
            <span className="min-w-0 flex-1 truncate italic text-neutral-600">Open · minimum contract</span>
            <span className="font-mono text-neutral-600">65</span>
            <span className="w-8 text-right font-mono text-neutral-700">—</span>
          </li>
        ),
      )}
    </ul>
  );
}
