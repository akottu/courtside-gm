import Eyebrow from "@/components/kit/Eyebrow";
import type { RosterEntry } from "@/domain/types";
import { surname } from "@/domain/players/names";

interface DraftHighlightsProps {
  /** The user's drafted players. */
  roster: RosterEntry[];
  /** What each side started with ($25 standard, $100 Full GM…), to judge value. */
  budget?: number;
  /**
   * The series winner's players when that isn't the user: the MVP is always
   * the best player on the winning team.
   */
  winnerRoster?: RosterEntry[];
  /** Who that winner is ("CPU", a rival's name), shown on the MVP tile. */
  winnerName?: string;
}

/**
 * Value of a pick: rating, minus what it cost as a share of the whole budget.
 * Spending your entire budget on one player costs 40 points of value, so a
 * $1 97 beats a $1 94, and a $3 95 beats a free 80.
 */
function value(entry: RosterEntry, budget: number): number {
  return entry.player.rating - (40 * entry.paid) / budget;
}

const lastName = surname;

/**
 * Biggest Steal / MVP / Biggest Spend tiles on every results screen, always
 * all three. Steal and Spend are the user's picks; the MVP is the best player
 * on whichever team won the series. The steal is never the MVP; the biggest
 * spend can be (a pricey MVP is worth calling out).
 */
export default function DraftHighlights({ roster, budget = 25, winnerRoster, winnerName }: DraftHighlightsProps) {
  if (roster.length === 0) return null;

  // Highest rating; on a tie the cheaper player is the better story.
  const mvpPool = winnerRoster && winnerRoster.length > 0 ? winnerRoster : roster;
  const mvpIsTheirs = mvpPool !== roster;
  const mvp = mvpPool.reduce((best, e) =>
    e.player.rating > best.player.rating || (e.player.rating === best.player.rating && e.paid < best.paid) ? e : best,
  );
  // The steal is someone other than the MVP, so the tiles name different players.
  const stealPool = roster.length > 1 ? roster.filter((e) => e !== mvp) : roster;
  const steal = stealPool.reduce((best, e) => (value(e, budget) > value(best, budget) ? e : best));
  // Most money paid; among equal spends the weakest player is the bigger overpay.
  const bigSpend = roster.reduce((top, e) =>
    e.paid > top.paid || (e.paid === top.paid && e.player.rating < top.player.rating) ? e : top,
  );
  const spentNothing = bigSpend.paid === 0;

  const tile = (label: string, name: string, nameClass: string, detail: string) => (
    <div className="rounded-xl border border-neutral-800 bg-neutral-900/50 px-2 py-2.5 text-center">
      <Eyebrow size="xs" className="text-neutral-500">
        {label}
      </Eyebrow>
      <p className={`mt-1 truncate font-player text-base ${nameClass}`}>{name}</p>
      <p className="text-2xs text-neutral-500">{detail}</p>
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-md">
      <Eyebrow as="h3" className="mb-2 text-center text-neutral-500">
        Draft Highlights
      </Eyebrow>
      <div className="grid grid-cols-3 gap-2">
        {tile(
          "Biggest Steal",
          lastName(steal.player.name) ?? "",
          "text-emerald-400",
          `${steal.player.rating} OVR · ${steal.auto ? "free" : `$${steal.paid}`}`,
        )}
        {tile(
          "MVP",
          lastName(mvp.player.name) ?? "",
          "text-brand-400",
          `${mvp.player.rating} OVR · $${mvp.paid}${mvpIsTheirs ? ` · ${winnerName ?? "CPU"}` : ""}`,
        )}
        {spentNothing
          ? tile("Biggest Spend", "None", "text-neutral-500", "all free")
          : tile(
              "Biggest Spend",
              lastName(bigSpend.player.name) ?? "",
              "text-red-400",
              `${bigSpend.player.rating} OVR · $${bigSpend.paid}`,
            )}
      </div>
    </div>
  );
}
