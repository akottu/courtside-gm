"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Avatar from "@/components/Avatar";
import { useAuth } from "@/lib/AuthContext";
import { CATEGORIES } from "@/lib/categories";
import { matchAction, useMyMatches } from "@/lib/matchClient";
import { groupAction, useMyGroups, type GroupMatchRow } from "@/lib/groupClient";
import { isMyMove, viewFor, type MatchRow } from "@/lib/pvp";
import { categoryName } from "@/lib/stats";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

interface PvpLeaderRow {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  rating: number;
  wins: number;
  losses: number;
}

const FORMAT_LABEL = { sealed: "Sealed list", rounds: "Round by round", group: "Group" } as const;
type BoardFormat = keyof typeof FORMAT_LABEL;

function groupLine(g: GroupMatchRow & { mySubmitted: boolean }, userId: string): { text: string; urgent: boolean } {
  const n = g.state?.seats.length ?? g.size;
  if (g.status === "waiting") return { text: `Group lobby · ${g.size} seats`, urgent: false };
  if (g.status === "active") {
    return g.mySubmitted ? { text: `Group of ${n} · waiting on lists`, urgent: false } : { text: `Group of ${n} · your list is due`, urgent: true };
  }
  const seat = g.state?.seats.findIndex((s) => s.userId === userId) ?? -1;
  const place = seat >= 0 ? g.results?.place[seat] : undefined;
  if (place === 1) return { text: `Won the group of ${n}`, urgent: false };
  const champ = g.results && g.state ? g.state.seats[g.results.champion].name : "someone";
  return { text: `Group of ${n} · ${champ} won${place ? `, you were ${place === 2 ? "2nd" : place === 3 ? "3rd" : `${place}th`}` : ""}`, urgent: false };
}

function statusLine(match: MatchRow, userId: string): { text: string; urgent: boolean } {
  const opp = viewFor(match, userId).opponentName;
  if (match.status === "waiting") {
    return match.host_id === userId
      ? { text: "Waiting for someone to join", urgent: false }
      : { text: `${match.host_name} challenged you`, urgent: true };
  }
  if (match.status === "done" || match.status === "forfeit") {
    const won = match.winner_id === userId;
    return { text: `${won ? "Won" : "Lost"} vs ${opp}${match.status === "forfeit" ? " (forfeit)" : ""}`, urgent: false };
  }
  return isMyMove(match, userId)
    ? { text: `Your move vs ${opp}`, urgent: true }
    : { text: `Waiting on ${opp}`, urgent: false };
}

/** Head-to-head on the home page: start a match, join by code, your matches, and the PvP board. */
export default function PvpPanel() {
  const router = useRouter();
  const { enabled, loading, user, signInWithGoogle } = useAuth();
  const { matches, failed } = useMyMatches(user?.id ?? null);
  const { groups } = useMyGroups(user?.id ?? null);
  const [mode, setMode] = useState<"duel" | "group">("duel");
  const [groupSize, setGroupSize] = useState(4);
  const [category, setCategory] = useState<string>(CATEGORIES[0].id);
  const [format, setFormat] = useState<"sealed" | "rounds">("sealed");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [board, setBoard] = useState<PvpLeaderRow[] | null>(null);
  const [boardFormat, setBoardFormat] = useState<BoardFormat>("sealed");

  useEffect(() => {
    if (!supabase) return;
    setBoard(null);
    void supabase.rpc("get_pvp_leaderboard", { p_format: boardFormat, p_limit: 10 }).then(({ data, error: err }) => {
      if (!err) setBoard((data ?? []) as PvpLeaderRow[]);
    });
  }, [user, boardFormat]);

  if (!enabled || !isSupabaseConfigured) return null;

  async function create() {
    setBusy(true);
    setError(null);
    if (mode === "group") {
      const result = await groupAction({ op: "create", category, size: groupSize });
      setBusy(false);
      if (result.ok) router.push(`/group/${result.data.id as string}`);
      else setError(result.error);
      return;
    }
    const result = await matchAction({ op: "create", category, format });
    setBusy(false);
    if (result.ok) router.push(`/match/${result.data.id as string}`);
    else setError(result.error);
  }

  async function joinByCode() {
    if (!supabase) return;
    const clean = code.trim().toUpperCase();
    if (clean.length !== 6) {
      setError("Join codes are 6 characters.");
      return;
    }
    setBusy(true);
    setError(null);
    const { data: group } = await supabase.from("group_matches").select("id").eq("code", clean).maybeSingle();
    if (group) {
      setBusy(false);
      router.push(`/group/${group.id as string}`);
      return;
    }
    const { data } = await supabase.from("matches").select("id, status").eq("code", clean).maybeSingle();
    setBusy(false);
    if (!data) setError("No open match with that code.");
    else router.push(`/match/${data.id as string}`);
  }

  const open = (matches ?? []).filter((m) => m.status === "waiting" || m.status === "active");
  const recent = (matches ?? []).filter((m) => m.status === "done" || m.status === "forfeit").slice(0, 3);
  const openGroups = (groups ?? []).filter((g) => g.status === "waiting" || g.status === "active");
  const recentGroups = (groups ?? []).filter((g) => g.status === "done").slice(0, 3);
  const myTurnCount = user
    ? open.filter((m) => isMyMove(m, user.id) || (m.status === "waiting" && m.host_id !== user.id)).length +
      openGroups.filter((g) => g.status === "active" && !g.mySubmitted).length
    : 0;

  return (
    <section className="w-full text-left">
      <h2 className="mb-1 text-center text-sm font-bold uppercase tracking-widest text-amber-400">
        Play vs Friends
        {myTurnCount > 0 && (
          <span className="ml-2 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-extrabold text-black">
            {myTurnCount} your move
          </span>
        )}
      </h2>
      <p className="mb-3 text-center text-xs text-neutral-600">Same blind-bid draft, against your friends. Take turns whenever you like.</p>

      {loading ? null : !user ? (
        <div className="rounded-2xl border border-neutral-800 bg-neutral-900/40 px-5 py-5 text-center">
          <p className="text-sm text-neutral-400">Sign in to challenge friends.</p>
          <button
            onClick={() => void signInWithGoogle()}
            className="mt-3 rounded-xl bg-amber-500 px-4 py-2 text-sm font-bold text-black transition hover:bg-amber-400"
          >
            Sign in with Google
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4">
            <div className="mb-3 grid grid-cols-2 gap-1 rounded-xl bg-neutral-950 p-1">
              {(
                [
                  ["duel", "1 vs 1"],
                  ["group", "Group (3-8)"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  onClick={() => setMode(value)}
                  className={`rounded-lg py-1.5 text-xs font-bold transition ${
                    mode === value ? "bg-neutral-800 text-white" : "text-neutral-500 hover:text-neutral-300"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setCategory(c.id)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                    category === c.id
                      ? "border-amber-500 bg-amber-500/10 text-amber-300"
                      : "border-neutral-800 text-neutral-500 hover:text-neutral-300"
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>
            {mode === "group" ? (
              <div className="mt-3">
                <p className="mb-1.5 text-[11px] text-neutral-500">
                  How many GMs? Pool of {groupSize * 5}, sealed lists, then a seeded playoff bracket.
                </p>
                <div className="flex gap-1.5">
                  {[3, 4, 5, 6, 7, 8].map((n) => (
                    <button
                      key={n}
                      onClick={() => setGroupSize(n)}
                      className={`h-9 flex-1 rounded-lg border font-mono text-sm font-bold transition ${
                        groupSize === n
                          ? "border-amber-500 bg-amber-500/10 text-amber-300"
                          : "border-neutral-800 text-neutral-500 hover:text-neutral-300"
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
            <div className="mt-3 grid grid-cols-2 gap-1.5">
              {(
                [
                  ["sealed", "Sealed list", "One turn each: bid on the whole pool at once"],
                  ["rounds", "Round by round", "Bid on one player at a time"],
                ] as const
              ).map(([value, label, hint]) => (
                <button
                  key={value}
                  onClick={() => setFormat(value)}
                  className={`rounded-xl border px-3 py-2 text-left transition ${
                    format === value ? "border-amber-500 bg-amber-500/10" : "border-neutral-800 hover:border-neutral-700"
                  }`}
                >
                  <span className={`block text-xs font-bold ${format === value ? "text-amber-300" : "text-neutral-300"}`}>{label}</span>
                  <span className="block text-[11px] leading-snug text-neutral-500">{hint}</span>
                </button>
              ))}
            </div>
            )}
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <button
                onClick={() => void create()}
                disabled={busy}
                className="rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-black transition hover:bg-amber-400 disabled:opacity-50 sm:flex-1"
              >
                {mode === "group" ? `Create ${groupSize}-GM draft & get link` : "Create match & get link"}
              </button>
              <div className="flex gap-2 sm:flex-1">
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  onKeyDown={(e) => e.key === "Enter" && void joinByCode()}
                  placeholder="JOIN CODE"
                  maxLength={6}
                  className="w-full min-w-0 rounded-xl border border-neutral-800 bg-neutral-950 px-3 py-2.5 font-mono text-sm uppercase tracking-widest text-white placeholder:text-neutral-700 focus:border-amber-500 focus:outline-none"
                />
                <button
                  onClick={() => void joinByCode()}
                  disabled={busy}
                  className="rounded-xl border border-neutral-700 bg-neutral-800 px-4 text-sm font-bold text-neutral-300 transition hover:bg-neutral-700 disabled:opacity-50"
                >
                  Join
                </button>
              </div>
            </div>
            {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
          </div>

          {failed ? (
            <p className="text-xs text-neutral-600">Your matches are unavailable right now.</p>
          ) : (
            [...open, ...recent, ...openGroups, ...recentGroups].length > 0 && (
              <ul className="flex flex-col gap-1.5">
                {openGroups.map((g) => {
                  const line = groupLine(g, user.id);
                  return (
                    <li key={g.id}>
                      <Link
                        href={`/group/${g.id}`}
                        className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 transition hover:border-amber-500 ${
                          line.urgent ? "border-amber-500/50 bg-amber-500/5" : "border-neutral-800 bg-neutral-900/40"
                        }`}
                      >
                        <span className={`truncate text-sm font-semibold ${line.urgent ? "text-amber-300" : "text-neutral-300"}`}>{line.text}</span>
                        <span className="shrink-0 text-xs text-neutral-600">{categoryName(g.category)}</span>
                      </Link>
                    </li>
                  );
                })}
                {[...open, ...recent].map((m) => {
                  const line = statusLine(m, user.id);
                  return (
                    <li key={m.id}>
                      <Link
                        href={`/match/${m.id}`}
                        className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 transition hover:border-amber-500 ${
                          line.urgent ? "border-amber-500/50 bg-amber-500/5" : "border-neutral-800 bg-neutral-900/40"
                        }`}
                      >
                        <span className={`truncate text-sm font-semibold ${line.urgent ? "text-amber-300" : "text-neutral-300"}`}>
                          {line.text}
                        </span>
                        <span className="shrink-0 text-xs text-neutral-600">{categoryName(m.category)}</span>
                      </Link>
                    </li>
                  );
                })}
                {recentGroups.map((g) => (
                  <li key={g.id}>
                    <Link
                      href={`/group/${g.id}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-neutral-800 bg-neutral-900/40 px-4 py-2.5 transition hover:border-amber-500"
                    >
                      <span className="truncate text-sm font-semibold text-neutral-300">{groupLine(g, user.id).text}</span>
                      <span className="shrink-0 text-xs text-neutral-600">{categoryName(g.category)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )
          )}
        </div>
      )}

      {board && (
        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-widest text-neutral-500">Head-to-head rankings</h3>
            <div className="flex gap-1">
              {(["sealed", "rounds", "group"] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setBoardFormat(f)}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
                    boardFormat === f ? "bg-neutral-800 text-white" : "text-neutral-500 hover:text-neutral-300"
                  }`}
                >
                  {FORMAT_LABEL[f]}
                </button>
              ))}
            </div>
          </div>
          {board.length === 0 && (
            <p className="rounded-xl border border-neutral-800 bg-neutral-900/40 px-4 py-4 text-center text-xs text-neutral-500">
              No {FORMAT_LABEL[boardFormat].toLowerCase()} matches finished yet.
            </p>
          )}
          <ol className="flex flex-col gap-1.5">
            {board.map((row, i) => (
              <li
                key={row.user_id}
                className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${
                  row.user_id === user?.id ? "border-amber-500/50 bg-amber-500/5" : "border-neutral-800 bg-neutral-900/40"
                }`}
              >
                <span className="w-5 text-center font-mono text-xs font-bold text-neutral-500">{i + 1}</span>
                <Avatar name={row.display_name} url={row.avatar_url} size={26} />
                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-white">{row.display_name}</span>
                <span className="font-mono text-xs text-neutral-500">
                  {row.wins}-{row.losses}
                </span>
                <span className="w-12 text-right font-mono text-sm font-bold text-amber-400">{row.rating}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
