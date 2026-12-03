"use client";

import Link from "next/link";
import Avatar from "@/components/ui/Avatar";
import Coins from "@/components/ui/Coins";
import type { ScoredTeam } from "@/hooks/useFranchiseTable";
import { useFranchiseMonth } from "@/hooks/useFranchiseMonth";
import { FRANCHISE_PLAYOFF_TEAMS, franchisePrize } from "@/domain/modes/franchise";

/** How many teams a board shows, plus yours when it's lower. */
const SHOWN = 5;

/** This month's power rankings: the top teams with their score and the money they have left. */
export function FranchiseRankings({ table, meId }: { table: ScoredTeam[]; meId: string | null }) {
  const myIndex = meId ? table.findIndex((t) => t.id === meId) : -1;
  const row = (t: ScoredTeam, rank: number) => (
    <TeamRow
      key={t.id}
      id={t.id}
      rank={rank}
      name={t.name ?? (t.id === meId ? "Your team" : "GM")}
      avatar={t.avatar ?? null}
      sub={t.money !== undefined ? `$${t.money} left` : null}
      score={t.score}
      tag={rank <= FRANCHISE_PLAYOFF_TEAMS ? "Playoffs" : null}
      isMe={t.id === meId}
    />
  );
  return (
    <ol className="flex flex-col gap-1.5">
      <Head />
      {table.slice(0, SHOWN).map((t, i) => row(t, i + 1))}
      {myIndex >= SHOWN && (
        <>
          <li className="text-center text-xs text-neutral-700">&middot; &middot; &middot;</li>
          {row(table[myIndex], myIndex + 1)}
        </>
      )}
    </ol>
  );
}

/** Last month's final standings: each team's final score and what the playoffs paid it. */
export function FranchiseLastMonth({ month, meId }: { month: string; meId: string | null }) {
  const result = useFranchiseMonth(month);
  if (result.status === "loading")
    return (
      <div className="flex flex-col gap-1.5">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-[54px] animate-pulse rounded-xl bg-neutral-900/70" />
        ))}
      </div>
    );
  if (result.status === "failed")
    return (
      <p className="rounded-xl border border-neutral-800 bg-neutral-900/40 px-4 py-5 text-center text-xs text-neutral-500">
        Last month&rsquo;s results aren&rsquo;t in yet.
      </p>
    );
  const { standings, bracket, champion } = result.data;
  const myIndex = meId ? standings.findIndex((t) => t.userId === meId) : -1;
  const row = (i: number) => {
    const t = standings[i];
    const prize = franchisePrize(t.userId, bracket, champion);
    return (
      <TeamRow
        key={t.userId}
        id={t.userId}
        rank={t.rank}
        name={t.name}
        avatar={t.avatar ?? null}
        sub={t.userId === champion ? "Champion" : t.money !== undefined ? `$${t.money} left` : null}
        score={t.score}
        coins={prize > 0 ? prize : null}
        isMe={t.userId === meId}
      />
    );
  };
  return (
    <ol className="flex flex-col gap-1.5">
      <Head />
      {standings.slice(0, SHOWN).map((_, i) => row(i))}
      {myIndex >= SHOWN && (
        <>
          <li className="text-center text-xs text-neutral-700">&middot; &middot; &middot;</li>
          {row(myIndex)}
        </>
      )}
    </ol>
  );
}

function Head() {
  return (
    <li
      aria-hidden
      className="flex items-center gap-3 px-3 text-3xs font-bold uppercase tracking-wider text-neutral-600"
    >
      <span className="w-5 shrink-0 text-center">#</span>
      <span className="flex-1 pl-[38px]">GM</span>
      <span className="w-20 shrink-0 text-right">Team</span>
    </li>
  );
}

/** One team, the same height as every other home board's rows. */
function TeamRow(props: {
  id: string;
  rank: number;
  name: string;
  avatar: string | null;
  /** Under the name: money left, or "Champion". */
  sub: string | null;
  score: number;
  /** Under the score: "Playoffs" this month, or the coins a finished month paid. */
  tag?: string | null;
  coins?: number | null;
  isMe: boolean;
}) {
  return (
    <li
      className={`flex h-[54px] items-center gap-3 rounded-xl border px-3 ${
        props.isMe ? "border-brand-500/50 bg-brand-500/5" : "border-neutral-800 bg-neutral-900/40"
      }`}
    >
      <span className="w-5 shrink-0 text-center font-mono text-xs font-bold text-neutral-500">{props.rank}</span>
      <Avatar name={props.name} url={props.avatar} size={26} />
      <Link
        href={`/profile/${props.id}`}
        className="flex min-w-0 flex-1 flex-col text-left underline-offset-2 hover:underline"
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate text-sm font-semibold text-white">{props.name}</span>
          {props.isMe && <span className="text-3xs font-bold uppercase text-brand-400">you</span>}
        </span>
        {props.sub && (
          <span
            className={`truncate text-3xs font-bold uppercase tracking-wide ${
              props.sub === "Champion" ? "text-fuchsia-300" : "text-neutral-500"
            }`}
          >
            {props.sub}
          </span>
        )}
      </Link>
      <span className="flex w-20 shrink-0 flex-col items-end leading-tight">
        <span className="font-mono text-sm font-bold text-fuchsia-300">{props.score.toFixed(1)}</span>
        {props.coins ? (
          <Coins amount={props.coins} className="text-3xs" />
        ) : props.tag ? (
          <span className="text-3xs font-bold uppercase tracking-wide text-neutral-500">{props.tag}</span>
        ) : null}
      </span>
    </li>
  );
}
