"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import ModeName from "@/components/kit/ModeName";
import { PoolLabel } from "@/components/ui/TeamBadge";
import { gameMode, GROUP_RATED_MODES } from "@/domain/modes/modes";
import { groupModeKindOf, modeKindOf } from "@/domain/modes/catalog";
import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/hooks/AuthContext";
import { useMyGroups, type GroupMatchRow } from "@/hooks/groupClient";
import { roundToPlay, standingsOf } from "@/domain/pvp/groupGauntlet";
import { useMyMatches } from "@/hooks/matchClient";
import { isMyMove, viewFor, type MatchRow } from "@/domain/pvp/pvp";
import { categoryName } from "@/domain/simulation/stats";

type Item = {
  key: string;
  href: string;
  text: string;
  sub: React.ReactNode;
  urgent: boolean;
  live: boolean;
  active: boolean;
  at: string;
};

const ordinal = (n: number) => (n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`);

function duelItem(m: MatchRow, userId: string): Item {
  const opp = viewFor(m, userId).opponentName;
  const live = m.format === "live";
  const sub = (
    <>
      <ModeName kind={modeKindOf(m.mode)}>{gameMode(m.mode).name}</ModeName> ·{" "}
      <PoolLabel id={m.category} name={categoryName(m.category)} />
      {/* Round by round is how games are played; only the other ways are named. */}
      {live ? " · Live" : m.format === "sealed" ? " · Sealed list" : ""}
    </>
  );
  const base = { key: m.id, href: `/match/${m.id}`, sub, live, at: m.last_move_at };
  if (m.status === "waiting") {
    return m.host_id === userId
      ? { ...base, text: "Waiting for an opponent", urgent: false, active: true }
      : { ...base, text: `${m.host_name} challenged you`, urgent: true, active: true };
  }
  if (m.status === "done" || m.status === "forfeit") {
    const won = m.winner_id === userId;
    return {
      ...base,
      text: `${won ? "Won" : "Lost"} vs ${opp}${m.status === "forfeit" ? " (forfeit)" : ""}`,
      urgent: false,
      active: false,
    };
  }
  return isMyMove(m, userId)
    ? { ...base, text: live ? `Live now vs ${opp}` : `Your move vs ${opp}`, urgent: true, active: true }
    : { ...base, text: `Waiting on ${opp}`, urgent: false, active: true };
}

function gauntletItem(g: GroupMatchRow & { myMove: boolean }, userId: string): Item {
  const players = g.gauntlet?.players ?? [];
  const n = players.length || g.size;
  const sub = (
    <>
      <ModeName kind={groupModeKindOf(g.mode)}>The Cut</ModeName> · group of {n}
    </>
  );
  const base = { key: g.id, href: `/group/${g.id}`, sub, live: false, at: g.last_move_at };
  if (g.status === "waiting") return { ...base, text: "Lobby filling up", urgent: false, active: true };
  const me = players.find((p) => p.userId === userId);
  if (g.status === "active") {
    const round = g.gauntlet && me ? roundToPlay(g.gauntlet, me) : null;
    if (g.myMove && me && round !== null)
      return { ...base, text: `Your round ${round} is up`, urgent: true, active: true };
    if (me && me.status === "out") return { ...base, text: "You're out · still going", urgent: false, active: true };
    return {
      ...base,
      text: g.gauntlet?.elimination ? "Waiting on the others" : "Waiting on the others' runs",
      urgent: false,
      active: true,
    };
  }
  const standings = g.gauntlet ? standingsOf(g.gauntlet) : [];
  const mine = standings.find((p) => p.userId === userId);
  return {
    ...base,
    text:
      mine?.place === 1
        ? "You won The Cut"
        : `${standings[0]?.name ?? "Someone"} won${mine ? ` · you were ${ordinal(mine.place)}` : ""}`,
    urgent: false,
    active: false,
  };
}

function groupItem(g: GroupMatchRow & { myMove: boolean }, userId: string): Item {
  if (g.mode === "gauntlet") return gauntletItem(g, userId);
  const n = g.state?.seats.length ?? g.size;
  const live = g.pace === "live";
  // Named only when it isn't the usual way (a Sealed List is always sealed lists).
  const style =
    g.format === "sealed"
      ? live
        ? "Live sealed"
        : g.mode === "sealed-list"
          ? null
          : "Sealed list"
      : live
        ? "Live"
        : null;
  const modeName = GROUP_RATED_MODES.find((x) => x.id === (g.mode ?? "playoff-run"))?.name ?? "Group game";
  const sub = (
    <>
      <ModeName kind={groupModeKindOf(g.mode)}>{modeName}</ModeName> ·{" "}
      <PoolLabel id={g.category} name={categoryName(g.category)} />
      {style && ` · ${style}`} · group of {n}
    </>
  );
  const base = { key: g.id, href: `/group/${g.id}`, sub, live, at: g.last_move_at };
  if (g.status === "waiting") return { ...base, text: "Lobby filling up", urgent: false, active: true };
  if (g.status === "active") {
    const sealed = g.format === "sealed";
    if (g.myMove)
      return {
        ...base,
        text: sealed ? "Your list is due" : live ? "Live now" : "Your bid is due",
        urgent: true,
        active: true,
      };
    return {
      ...base,
      text: sealed ? "Waiting on the others' lists" : "Waiting on the others' bids",
      urgent: false,
      active: true,
    };
  }
  const seat = g.state?.seats.findIndex((s) => s.userId === userId) ?? -1;
  const place = seat >= 0 ? g.results?.place[seat] : undefined;
  const champ = g.results && g.state ? g.state.seats[g.results.champion].name : "Someone";
  return {
    ...base,
    text: place === 1 ? "You won the group" : `${champ} won${place ? ` · you were ${ordinal(place)}` : ""}`,
    urgent: false,
    active: false,
  };
}

/**
 * The viewer's head-to-head and group games, things waiting on them first.
 * `scope` keeps friends' games and online games on their own pages.
 */
/** Games listed before "Show all". */
const SHOWN = 3;

export default function YourGames({
  scope,
  title = "Your games",
  hideWhenEmpty = false,
}: {
  scope: "all" | "friends" | "online";
  title?: string;
  hideWhenEmpty?: boolean;
}) {
  const { user } = useAuth();
  const { matches } = useMyMatches(user?.id ?? null);
  const { groups } = useMyGroups(user?.id ?? null);
  const [tab, setTab] = useState<"active" | "completed">("active");
  const [showAll, setShowAll] = useState(false);

  if (!user || matches === null || groups === null) return null;

  const inScope = (v: string | undefined) => scope === "all" || (scope === "online" ? v === "public" : v !== "public");
  const items = [
    ...matches.filter((m) => inScope(m.visibility)).map((m) => duelItem(m, user.id)),
    ...groups.filter((g) => inScope(g.visibility)).map((g) => groupItem(g, user.id)),
  ];
  const active = items
    .filter((i) => i.active)
    .sort((a, b) => Number(b.urgent) - Number(a.urgent) || b.at.localeCompare(a.at));
  const completed = items.filter((i) => !i.active).sort((a, b) => b.at.localeCompare(a.at));
  if (active.length === 0 && completed.length === 0 && hideWhenEmpty) return null;
  const due = active.filter((i) => i.urgent).length;
  const shown = tab === "active" ? active : completed;

  return (
    <section className="w-full text-left">
      <Eyebrow as="h2" size="lg" className="mb-2 text-accent">
        {title}
        {due > 0 && (
          <span className="ml-2 rounded-full bg-accent-fill px-2 py-0.5 text-3xs font-extrabold text-black">
            {due} your move
          </span>
        )}
      </Eyebrow>
      <div className="mb-2 flex gap-1">
        <button
          onClick={() => {
            setTab("active");
            setShowAll(false);
          }}
          className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
            tab === "active" ? "bg-accent-fill/20 text-accent-soft" : "text-ink-faint hover:text-ink-body"
          }`}
        >
          Active{active.length > 0 ? ` (${active.length})` : ""}
        </button>
        <button
          onClick={() => {
            setTab("completed");
            setShowAll(false);
          }}
          className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
            tab === "completed" ? "bg-accent-fill/20 text-accent-soft" : "text-ink-faint hover:text-ink-body"
          }`}
        >
          Completed{completed.length > 0 ? ` (${completed.length})` : ""}
        </button>
      </div>
      {shown.length === 0 ? (
        <p className="rounded-xl border border-line bg-panel/40 px-4 py-4 text-center text-xs text-ink-faint">
          {tab === "active" ? "No active games." : "No completed games yet."}
        </p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {(showAll ? shown : shown.slice(0, SHOWN)).map((i) => (
            <li key={i.key}>
              <Link
                href={i.href}
                className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 transition hover:border-accent-line ${
                  i.urgent ? "border-accent-line/50 bg-accent-fill/5" : "border-line bg-panel/40"
                } ${i.active ? "" : "opacity-70"}`}
              >
                <span className="min-w-0">
                  <span
                    className={`block truncate text-sm font-semibold ${i.urgent ? "text-accent-soft" : "text-ink-soft"}`}
                  >
                    {i.live && i.active && (
                      <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-danger-fill align-middle" />
                    )}
                    {i.text}
                  </span>
                  <span className="block truncate text-2xs text-ink-faint">{i.sub}</span>
                </span>
                <span className="shrink-0 text-ink-dim">&rsaquo;</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {shown.length > SHOWN && (
        <button
          onClick={() => setShowAll((v) => !v)}
          className="mt-1.5 w-full text-center text-xs font-semibold text-ink-faint hover:text-accent transition"
        >
          {showAll ? "Show less" : `Show all ${shown.length}`}
        </button>
      )}
    </section>
  );
}
