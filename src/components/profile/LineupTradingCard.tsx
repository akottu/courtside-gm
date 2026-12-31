import NoteChip from "@/components/draft/NoteChip";
import PlayerSilhouette from "@/components/ui/PlayerSilhouette";
import { tierBorder, tierText } from "@/components/ui/tierStyle";
import { jerseyColors } from "@/domain/players/jerseyColors";
import type { LineupSeat } from "@/domain/progression/bestLineups";
import { jerseyNumber, playerLine } from "@/domain/types";
import { playerAdjustments } from "@/domain/draft/adjustments";
import NetAdjustment from "@/components/ui/NetAdjustment";
import { kitSeason } from "@/domain/players/jerseyEras";

const CARD_FILL = "linear-gradient(to bottom, #171717, #0a0a0a)";

/**
 * A starter on a profile's court as a trading card: his team's colors behind a
 * big jersey, his rating in its tier's metal, and the line a Full GM result
 * shows (positions, season, team, role, price, and the net of his adjustments).
 */
export default function LineupTradingCard({ seat }: { seat: LineupSeat }) {
  const { player: p, label, paid, penalty, chem, note } = seat;
  const border = tierBorder(p.rating, CARD_FILL, true);
  const rating = tierText(p.rating, true);
  const { body, trim } = jerseyColors(p.teams, p.name, undefined, kitSeason(p));
  return (
    <div
      className={`relative flex h-full flex-col overflow-hidden rounded-2xl border-2 ${border.className}`}
      style={border.style}
    >
      <div
        className="flex flex-col items-center pb-2 pt-2"
        style={{ background: `linear-gradient(160deg, ${body}, ${trim}55 70%, #0a0a0a)` }}
      >
        <div className="flex w-full items-center justify-between px-2">
          <span className="rounded-md bg-black/50 px-1.5 py-0.5 font-badge text-2xs uppercase tracking-wide text-white">
            {label}
          </span>
          <span
            className={`font-rating text-3xl font-black leading-none drop-shadow ${rating.className}`}
            style={rating.style}
          >
            {p.rating}
          </span>
        </div>
        <PlayerSilhouette
          teams={p.teams}
          season={kitSeason(p)}
          number={jerseyNumber(p)}
          name={p.name}
          className="-mt-1 h-24 w-24"
        />
      </div>
      <div className="flex flex-1 flex-col items-center gap-1 px-2 pb-2 pt-1.5 text-center">
        <p className="font-player text-[15px] font-bold leading-tight text-white">{p.name}</p>
        <p className="text-2xs leading-tight text-neutral-400">{playerLine(p)}</p>
        {note && <NoteChip note={note} />}
        <div className="mt-auto flex w-full justify-around border-t border-white/10 pt-1.5 font-num text-xs font-bold">
          <span className="text-brand-400" title="Paid">
            ${paid}
          </span>
          <NetAdjustment
            items={playerAdjustments({ penalty, chemistry: chem, extra: seat.extra })}
            className="min-w-6"
          />
        </div>
      </div>
    </div>
  );
}
