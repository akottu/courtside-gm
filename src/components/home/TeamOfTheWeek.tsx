"use client";

import Link from "next/link";
import Avatar from "@/components/ui/Avatar";
import Icon from "@/components/ui/Icon";
import { card } from "@/components/ui";
import { categoryName } from "@/domain/simulation/stats";
import { useTeamOfTheWeek } from "@/hooks/useWeeklyFeatures";
import { surname } from "@/domain/players/names";

/** Team of the week: the strongest team a real person built last week, its five players, and a link to its game. */
export default function TeamOfTheWeek({ className = "" }: { className?: string }) {
  const team = useTeamOfTheWeek();
  if (team === undefined) return <div className={`${card} min-h-[120px] animate-pulse ${className}`} />;
  return (
    <section aria-labelledby="totw-h" className={`${card} flex min-w-0 flex-col gap-2 px-4 py-3 ${className}`}>
      <h2
        id="totw-h"
        className="flex items-baseline justify-between gap-2 text-3xs font-bold uppercase tracking-[0.16em] text-neutral-500"
      >
        <span className="truncate">Team of the week · last week</span>
        {team && (
          <span className="shrink-0 font-mono text-xs font-bold normal-case tracking-normal text-brand-400">
            {team.power.toFixed(1)} power
          </span>
        )}
      </h2>
      {!team ? (
        <p className="my-auto text-sm text-neutral-400">
          No teams built last week. Build one this week and it could be here.
        </p>
      ) : (
        <Link href={`/game/${team.gameId}`} className="group my-auto flex min-w-0 flex-col gap-2 rounded-lg transition">
          <span className="flex min-w-0 items-center gap-3">
            <Avatar name={team.name} url={team.avatarUrl} size={32} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-extrabold text-white group-hover:text-brand-300">
                {team.name}
              </span>
              <span className="block truncate text-2xs text-neutral-500">
                {categoryName(team.category)} · {team.won ? "won" : "lost"} {team.seriesResult}
              </span>
            </span>
            <Icon name="arrow_forward" className="shrink-0 text-neutral-500 group-hover:text-white" />
          </span>
          <ol className="grid grid-cols-5 gap-1.5">
            {team.roster.map((p) => (
              <li key={`${p.name}${p.position}`} className="min-w-0 rounded-md bg-white/[0.04] px-1.5 py-1 text-center">
                <span className="block text-4xs font-bold uppercase tracking-wide text-neutral-500">{p.position}</span>
                <span className="block truncate text-2xs font-bold text-white">{surname(p.name)}</span>
                {p.season && (
                  <span className="block text-4xs text-neutral-500">&rsquo;{String(p.season).slice(-2)}</span>
                )}
              </li>
            ))}
          </ol>
        </Link>
      )}
    </section>
  );
}
