"use client";

import Link from "next/link";
import { useMemo } from "react";
import Avatar from "@/components/ui/Avatar";
import Icon from "@/components/ui/Icon";
import { btnOutline } from "@/components/ui";
import { useAuth } from "@/hooks/AuthContext";
import { useFranchiseTable, type ScoredTeam } from "@/hooks/useFranchiseTable";
import { FRANCHISE_PLAYOFF_TEAMS, franchiseMonth, monthEnd, monthName } from "@/domain/modes/franchise";
import { useHomeSeed } from "./HomeSeed";

/**
 * Franchise of the Month on the home page, laid out like the cards beside it:
 * the month, where your team ranks, the way in, and the power rankings (top
 * 8 make the playoffs).
 */
export default function FranchiseCard({ expanded, onToggle }: { expanded: boolean; onToggle: () => void }) {
  const { user } = useAuth();
  const month = franchiseMonth();
  const seed = useHomeSeed();
  const table = useFranchiseTable(
    month,
    seed?.franchise && seed.franchise.month === month ? seed.franchise.table : undefined,
  );
  const daysLeft = Math.max(0, Math.ceil((monthEnd(month).getTime() - Date.now()) / 86_400_000));
  const standing = useMemo(() => {
    if (!table) return null;
    const i = user ? table.findIndex((t) => t.id === user.id) : -1;
    return { teams: table.length, rank: i >= 0 ? i + 1 : null, score: i >= 0 ? table[i].score : null };
  }, [table, user]);

  return (
    <section
      aria-labelledby="franchise-h"
      className={`flex w-full min-w-0 flex-col gap-2.5 rounded-[18px] border border-fuchsia-900/60 bg-[#140b16] p-5 text-left md:grid md:grid-rows-subgrid ${
        expanded ? "md:row-span-6" : "md:row-span-3"
      }`}
    >
      <div className="flex flex-wrap-reverse items-start justify-between gap-x-3 gap-y-1">
        <div className="min-w-0">
          <h2 id="franchise-h" className="text-xs font-bold uppercase tracking-[0.14em] text-fuchsia-300">
            Franchise of the month
          </h2>
          <p className="mt-1.5 flex items-center gap-2 text-[22px] font-extrabold text-white">
            <Icon name="castle" className="text-fuchsia-300" />
            {monthName(month)}
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 text-xs text-neutral-400">
          <Icon name="schedule" /> {daysLeft} day{daysLeft === 1 ? "" : "s"} left
        </span>
      </div>
      <p className="text-[15px] text-neutral-300">
        {standing?.rank ? (
          <>
            You&rsquo;re <span className="font-bold text-fuchsia-300">#{standing.rank}</span> of {standing.teams}{" "}
            &middot; team score {standing.score?.toFixed(1)}
          </>
        ) : (
          "Build a 13-man team from one live board · prices fall every hour · first to claim gets him"
        )}
      </p>
      <div className="mt-1 flex items-start gap-2">
        <Link
          href="/franchise"
          className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-[14px] bg-fuchsia-500 px-5 text-[15px] font-extrabold text-neutral-950 transition hover:bg-fuchsia-400"
        >
          {standing?.rank ? "Open the board" : "See the board"}
        </Link>
        <button onClick={onToggle} aria-expanded={expanded} className={`${btnOutline} min-h-[46px]`}>
          Standings <Icon name={expanded ? "keyboard_arrow_up" : "keyboard_arrow_down"} />
        </button>
      </div>

      {expanded && (
        <>
          <div className="mt-3 flex flex-wrap gap-1 text-xs font-semibold md:self-end">
            <span className="rounded-full bg-neutral-800 px-3 py-1 text-white">This month</span>
          </div>
          <p className="text-2xs text-neutral-500 md:self-end">
            Power rankings · team score with facilities · the top {FRANCHISE_PLAYOFF_TEAMS} make the playoffs
          </p>
          {table === null ? (
            <div className="flex flex-col gap-1.5 md:self-start">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-[54px] animate-pulse rounded-xl bg-neutral-900/70" />
              ))}
            </div>
          ) : table.length === 0 ? (
            <p className="rounded-xl border border-neutral-800 bg-neutral-900/40 px-4 py-5 text-center text-xs text-neutral-500 md:self-start">
              No teams yet this month. Be the first on the board.
            </p>
          ) : (
            <div className="min-w-0 md:self-start">
              <Rankings table={table} meId={user?.id ?? null} />
            </div>
          )}
        </>
      )}
    </section>
  );
}

/** The top five teams, plus yours if it's lower, each row the same height as the other home boards. */
function Rankings({ table, meId }: { table: ScoredTeam[]; meId: string | null }) {
  const SHOWN = 5;
  const myIndex = meId ? table.findIndex((t) => t.id === meId) : -1;
  const rows = table.slice(0, SHOWN).map((t, i) => ({ t, rank: i + 1 }));
  return (
    <ol className="flex flex-col gap-1.5">
      <li
        aria-hidden
        className="flex items-center gap-3 px-3 text-3xs font-bold uppercase tracking-wider text-neutral-600"
      >
        <span className="w-5 shrink-0 text-center">#</span>
        <span className="flex-1 pl-[38px]">GM</span>
        <span className="w-20 shrink-0 text-right">Team</span>
      </li>
      {rows.map(({ t, rank }) => (
        <TeamRow key={t.id} team={t} rank={rank} isMe={t.id === meId} />
      ))}
      {myIndex >= SHOWN && (
        <>
          <li className="text-center text-xs text-neutral-700">&middot; &middot; &middot;</li>
          <TeamRow team={table[myIndex]} rank={myIndex + 1} isMe />
        </>
      )}
    </ol>
  );
}

function TeamRow({ team, rank, isMe }: { team: ScoredTeam; rank: number; isMe: boolean }) {
  const name = team.name ?? (isMe ? "Your team" : "GM");
  return (
    <li
      className={`flex h-[54px] items-center gap-3 rounded-xl border px-3 ${
        isMe ? "border-brand-500/50 bg-brand-500/5" : "border-neutral-800 bg-neutral-900/40"
      }`}
    >
      <span className="w-5 shrink-0 text-center font-mono text-xs font-bold text-neutral-500">{rank}</span>
      <Avatar name={name} url={team.avatar ?? null} size={26} />
      <Link
        href={`/profile/${team.id}`}
        className="flex min-w-0 flex-1 items-center gap-1.5 underline-offset-2 hover:underline"
      >
        <span className="truncate text-sm font-semibold text-white">{name}</span>
        {isMe && <span className="text-3xs font-bold uppercase text-brand-400">you</span>}
      </Link>
      <span className="flex w-20 shrink-0 flex-col items-end leading-tight">
        <span className="font-mono text-sm font-bold text-fuchsia-300">{team.score.toFixed(1)}</span>
        {rank <= FRANCHISE_PLAYOFF_TEAMS && (
          <span className="text-3xs font-bold uppercase tracking-wide text-neutral-500">Playoffs</span>
        )}
      </span>
    </li>
  );
}
