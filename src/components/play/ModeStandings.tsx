"use client";

import Link from "next/link";
import Avatar from "@/components/ui/Avatar";
import Coins from "@/components/ui/Coins";
import Icon, { IconText } from "@/components/ui/Icon";
import PrizeLine from "@/components/progression/PrizeLine";
import { useAuth } from "@/hooks/AuthContext";
import { useModeStandings, useMyStanding, type MyStanding } from "@/hooks/useModeStandings";
import { GAUNTLET_STREAK_BOARD, PLAYOFF_RUNS_BOARD } from "@/domain/progression/modeBoards";
import { hourlyCoins, hourlyPrizes, RATING_BOARD_RULE } from "@/domain/progression/ratingPay";

/**
 * Column-table standings, left to right in ranking order: each column breaks
 * ties in the one before. Wins boards break remaining ties by fewer games.
 */
const RATING_COLUMNS = [{ label: "Rating", title: "Rating in this mode" }];

const STAT_COLUMNS: Record<string, { label: string; title: string }[]> = {
  "group-gauntlet": RATING_COLUMNS,
  "playoff-run": [
    { label: "🏆", title: "Championships" },
    { label: "Finals", title: "Finals appearances" },
    { label: "Semis", title: "Semifinal appearances" },
    { label: "Runs", title: "Runs played" },
  ],
};

const GAUNTLET_COLUMNS = [{ label: "Streak", title: "Best streak" }];

/** Every board has column names: its own, or Rating (Streak for Gauntlet). */
const columnsFor = (modeId: string) =>
  STAT_COLUMNS[modeId] ?? (modeId === "gauntlet" ? GAUNTLET_COLUMNS : RATING_COLUMNS);

/** What each board ranks by; every other mode ranks by rating. */
export const STANDINGS_LABEL: Record<string, string> = {
  gauntlet: "best streak",
  "playoff-run": "deepest runs",
};

/**
 * The hourly-paid board a mode's standings are: its rating (The Cut is rated
 * as "gauntlet"), or Gauntlet's streak and Playoff Run's titles boards
 * (src/domain/progression/modeBoards). Null for a mode that isn't paid.
 */
export function ratingFormatOf(modeId: string): string | null {
  if (modeId === "gauntlet") return GAUNTLET_STREAK_BOARD;
  if (modeId === "playoff-run") return PLAYOFF_RUNS_BOARD;
  const format = modeId === "group-gauntlet" ? "gauntlet" : modeId;
  return hourlyPrizes(format).length > 0 ? format : null;
}

/** One mode's standings: what it ranks by, the hourly prizes, and the top GMs. */
export default function ModeStandings({ modeId }: { modeId: string }) {
  const { user, displayName, avatarUrl } = useAuth();
  const { rows, loading } = useModeStandings(modeId);
  const mine = useMyStanding(modeId);
  const mode = { id: modeId };
  return (
    <div>
      <p className="mb-1 text-3xs font-bold uppercase tracking-widest text-neutral-500">
        Standings · {STANDINGS_LABEL[mode.id] ?? "rating"}
      </p>
      {ratingFormatOf(mode.id) ? (
        <PrizeLine
          prizes={hourlyPrizes(ratingFormatOf(mode.id)!)}
          per="hr"
          when="every hour"
          note={RATING_BOARD_RULE}
          className="mb-2"
        />
      ) : (
        <PrizeLine className="mb-2" />
      )}
      {loading ? (
        <div className="flex flex-col gap-1.5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-9 animate-pulse rounded-lg bg-neutral-900/70" />
          ))}
        </div>
      ) : !rows || rows.length === 0 ? (
        <p className="py-4 text-center text-xs text-neutral-600">No games yet. Be the first on the board!</p>
      ) : (
        <ol className="flex flex-col gap-1">
          <li className="flex items-center gap-2.5 px-3 text-4xs font-bold uppercase tracking-wider text-neutral-600">
            <span className="w-4 shrink-0" />
            <span className="flex-1">GM</span>
            {columnsFor(mode.id).map((c) => (
              <span key={c.label} title={c.title} className="w-12 shrink-0 text-center sm:w-14">
                <IconText text={c.label} />
              </span>
            ))}
            {ratingFormatOf(mode.id) && (
              <span title="Coins an hour for this place" className="w-14 shrink-0 text-right">
                Coins
              </span>
            )}
          </li>
          {rows.map((row, i) => {
            const isMe = user?.id === row.user_id;
            return (
              <li key={row.user_id}>
                <Link
                  href={`/profile/${row.user_id}`}
                  className={`flex items-center gap-2.5 rounded-lg border px-3 py-1.5 transition hover:border-brand-500/50 ${
                    isMe ? "border-brand-500/40 bg-brand-500/5" : "border-neutral-800/60 bg-neutral-900/30"
                  }`}
                >
                  <span className="w-4 shrink-0 text-center font-mono text-3xs font-bold text-neutral-500">
                    {i + 1}
                  </span>
                  <Avatar name={row.display_name} url={row.avatar_url} size={22} />
                  <span className="min-w-0 flex-1 truncate text-xs font-semibold text-white">
                    {row.display_name}
                    {isMe && <span className="ml-1 text-4xs font-bold uppercase text-brand-400">you</span>}
                  </span>
                  {row.stats ? (
                    row.stats.map((cell, ci) => (
                      <span
                        key={ci}
                        className={`w-12 shrink-0 whitespace-nowrap text-center font-mono text-2xs font-bold sm:w-14 sm:text-xs ${
                          cell.empty
                            ? "text-neutral-600"
                            : (cell.main ?? ci === 0)
                              ? "text-brand-400"
                              : "text-neutral-300"
                        }`}
                      >
                        {cell.text}
                      </span>
                    ))
                  ) : mode.id === "gauntlet" && row.best_streak != null ? (
                    <span className="w-12 shrink-0 text-center font-mono text-xs font-bold text-brand-400 sm:w-14">
                      <Icon name="local_fire_department" /> {row.best_streak}
                    </span>
                  ) : (
                    <span
                      className={`w-12 shrink-0 text-center font-mono text-xs font-bold sm:w-14 ${
                        row.net_wins > 0 ? "text-brand-400" : row.net_wins === 0 ? "text-neutral-400" : "text-red-400"
                      }`}
                    >
                      {row.net_wins > 0 ? "+" : ""}
                      {row.net_wins}
                    </span>
                  )}
                  {ratingFormatOf(mode.id) && (
                    <span className="w-14 shrink-0 text-right text-2xs sm:text-xs">
                      <Coins amount={hourlyCoins(ratingFormatOf(mode.id)!, i + 1)} per="hr" />
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ol>
      )}
      {!loading && user && mine && !rows?.some((r) => r.user_id === user.id) && (
        <MyStandingRow mine={mine} name={displayName ?? "You"} avatar={avatarUrl} below={!!rows?.length} />
      )}
    </div>
  );
}

/**
 * The player's own row when they aren't in the top five: their place (or a
 * dash while they aren't on the board, with what gets them on) and rating.
 */
function MyStandingRow({
  mine,
  name,
  avatar,
  below,
}: {
  mine: MyStanding;
  name: string;
  avatar: string | null;
  /** Under a board (with the dots between), or on its own. */
  below: boolean;
}) {
  const note =
    mine.place !== null
      ? null
      : mine.gamesNeeded > 0
        ? `${mine.gamesNeeded} more rated game${mine.gamesNeeded === 1 ? "" : "s"} to get on the board`
        : mine.inactive
          ? "Play a rated game to get back on the board"
          : null;
  return (
    <div className="mt-1 flex flex-col gap-1">
      {below && <p className="text-center text-xs text-neutral-700">&middot; &middot; &middot;</p>}
      <div className="flex items-center gap-2.5 rounded-lg border border-brand-500/40 bg-brand-500/5 px-3 py-1.5">
        <span className="w-4 shrink-0 text-center font-mono text-3xs font-bold text-neutral-500">
          {mine.place ?? "–"}
        </span>
        <Avatar name={name} url={avatar} size={22} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-xs font-semibold text-white">
            {name}
            <span className="ml-1 text-4xs font-bold uppercase text-brand-400">you</span>
          </span>
          {note && <span className="truncate text-4xs text-neutral-500">{note}</span>}
        </span>
        <span className="w-12 shrink-0 text-center font-mono text-xs font-bold text-brand-400 sm:w-14">
          {mine.rating ?? "–"}
        </span>
        <span className="w-14 shrink-0" />
      </div>
    </div>
  );
}
