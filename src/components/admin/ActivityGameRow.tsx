import Eyebrow from "@/components/kit/Eyebrow";
import Link from "next/link";
import Avatar from "@/components/ui/Avatar";
import { parseStyle } from "@/domain/progression/cosmetics";
import { savedModeName, type ActivityGame } from "@/domain/site/activityFeed";
import { categoryName } from "@/domain/simulation/stats";
import NameText from "@/components/ui/NameText";

const BADGE: Record<ActivityGame["who"], { label: string; className: string } | null> = {
  person: null,
  ai: { label: "AI GM", className: "border-violet-500/40 bg-violet-500/10 text-violet-300" },
  admin: { label: "Admin", className: "border-sky-500/40 bg-sky-500/10 text-sky-300" },
};

/**
 * One play in the admin feed: who, what mode and pool, against whom, and how
 * it went. The whole row opens the play's results (a saved game's recap, a
 * group game, the Franchise page) when it has one; the name and picture open
 * the GM's profile.
 */
export default function ActivityGameRow({ game, now }: { game: ActivityGame; now: number }) {
  const badge = BADGE[game.who];
  const style = parseStyle(game.avatar);
  return (
    <li className="relative flex items-start gap-3 border-b border-neutral-900 py-3 last:border-0">
      {game.href && (
        <Link
          href={game.href}
          className="absolute inset-0 rounded-lg hover:bg-neutral-900/60"
          aria-label={`${game.name}: ${savedModeName(game.mode)}, ${resultWord(game)} ${game.score}, open it`}
        />
      )}
      <Link href={`/profile/${game.userId}`} className="relative shrink-0" aria-hidden tabIndex={-1}>
        <Avatar name={game.name} url={game.avatar} size={36} />
      </Link>
      <div className="pointer-events-none relative min-w-0 flex-1">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <Link
            href={`/profile/${game.userId}`}
            className="pointer-events-auto truncate font-semibold text-white hover:underline"
          >
            <NameText text={game.name} color={style.color} tier={style.colorTier} />
          </Link>
          {badge && (
            <span
              className={`rounded-full border px-1.5 text-2xs font-bold uppercase tracking-wide ${badge.className}`}
            >
              {badge.label}
            </span>
          )}
          {game.weekly && (
            <Eyebrow as="span" size="sm" className="rounded-full border border-sky-500/40 px-1.5 text-sky-300">
              Weekly
            </Eyebrow>
          )}
          {game.daily && (
            <Eyebrow as="span" size="sm" className="rounded-full border border-brand-500/40 px-1.5 text-brand-300">
              Daily
            </Eyebrow>
          )}
        </div>
        <p className="mt-0.5 text-sm text-neutral-300">
          {[
            savedModeName(game.mode),
            game.pool ? categoryName(game.pool) : null,
            game.opponent ? `vs ${game.opponent}` : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        <p className="mt-0.5 text-xs text-neutral-500">
          <time dateTime={game.at} title={new Date(game.at).toLocaleString()}>
            {ago(game.at, now)}
          </time>
          {game.teamRating !== null && game.oppRating !== null && (
            <>
              {" "}
              · Power {game.teamRating.toFixed(1)} vs {game.oppRating.toFixed(1)}
            </>
          )}
          {game.detail && <> · {game.detail}</>}
        </p>
      </div>
      <div
        className="pointer-events-none relative flex shrink-0 flex-col items-end px-1.5 py-0.5"
        aria-label={`${resultWord(game)} ${game.score}`}
      >
        <Result game={game} />
      </div>
    </li>
  );
}

const resultWord = (game: ActivityGame) => (game.won === null ? "Result" : game.won ? "Won" : "Lost");

/** The result on the right: W/L and the score (or just the score with no winner), and any rating move. */
function Result({ game }: { game: ActivityGame }) {
  return (
    <>
      <span
        className={`font-num text-sm font-bold ${game.won === null ? "text-neutral-200" : game.won ? "text-emerald-400" : "text-red-400"}`}
      >
        {game.won === null ? "" : game.won ? "W " : "L "}
        {game.score}
      </span>
      {game.ratingChange !== null && (
        <span className="font-num text-xs text-neutral-400">
          {game.ratingChange > 0 ? "+" : ""}
          {game.ratingChange}
        </span>
      )}
    </>
  );
}

function ago(iso: string, now: number): string {
  const mins = Math.floor((now - Date.parse(iso)) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return days < 7 ? `${days}d ago` : new Date(iso).toLocaleDateString();
}
