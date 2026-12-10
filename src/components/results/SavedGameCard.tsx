import Link from "next/link";
import { PoolLabel } from "@/components/ui/TeamBadge";
import Icon from "@/components/ui/Icon";
import { shownResult, type GameRecord } from "@/domain/gameRecord";
import { categoryName } from "@/domain/simulation/stats";

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

/**
 * One row of a profile's game history: a scannable summary that opens the
 * game's full results (/game/[id]: both lineups, who it was against, the
 * series, the recap and the draft).
 */
export default function SavedGameCard({ game }: { game: GameRecord }) {
  const won = game.user_won;
  return (
    <li className="overflow-hidden rounded-xl border border-neutral-800 bg-neutral-900/40">
      <Link
        href={`/game/${game.id}`}
        className="flex w-full items-center gap-3 px-3 py-3 text-left transition hover:bg-neutral-900/80 sm:px-4"
      >
        <span
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
            won ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400"
          }`}
        >
          {won ? "W" : "L"}
        </span>

        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 items-center text-sm font-bold text-white">
            <PoolLabel id={game.category} name={categoryName(game.category)} />
            {game.opponent_name && (
              <span className="ml-1 min-w-0 shrink-0 truncate font-semibold text-neutral-400">
                &middot; vs {game.opponent_name}
              </span>
            )}
          </span>
          <span className="block text-2xs text-neutral-500">{formatDate(game.played_at)}</span>
        </span>

        <span className="shrink-0 text-right">
          <span className="block font-mono text-sm font-bold text-neutral-200">{shownResult(game)}</span>
          <span className="block text-2xs text-neutral-500">
            Power {Number(game.user_final_rating ?? game.user_avg_rating).toFixed(1)}
          </span>
        </span>

        <span className="shrink-0 text-neutral-600">
          <Icon name="chevron_right" />
        </span>
      </Link>
    </li>
  );
}
