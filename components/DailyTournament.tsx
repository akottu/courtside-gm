"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/AuthContext";
import { COINS } from "@/lib/coins";

interface RosterPlayer {
  id: number;
  name: string;
  rating: number;
  position: string;
}

interface TournamentEntry {
  user_id: string;
  display_name: string;
  team_rating: number;
  roster?: RosterPlayer[];
  is_cpu?: boolean;
}

interface BracketMatch {
  round: number;
  match: number;
  p1: string;
  p2: string;
  winner: string;
  score: string;
}

interface Tournament {
  id: string;
  date: string;
  pool_id: string;
  pool_name: string;
  status: "open" | "full" | "resolved";
  entries: TournamentEntry[];
  bracket: BracketMatch[] | null;
  winner_id: string | null;
  winner_name: string | null;
}

function MatchDetail({ t, m }: { t: Tournament; m: BracketMatch }) {
  const p1Entry = t.entries.find((e) => e.display_name === m.p1);
  const p2Entry = t.entries.find((e) => e.display_name === m.p2);
  const p1Won = m.winner === m.p1;

  return (
    <div className="mt-1.5 mb-1 rounded-lg bg-neutral-900/80 px-3 py-2">
      <div className="grid grid-cols-2 gap-3">
        {/* P1 roster */}
        <div>
          <p className={`text-[10px] font-bold ${p1Won ? "text-amber-400" : "text-neutral-500"}`}>
            {m.p1} {p1Won && "✓"}
            {p1Entry?.team_rating ? <span className="ml-1 font-normal text-neutral-600">{p1Entry.team_rating}</span> : null}
          </p>
          {p1Entry?.roster?.map((r) => (
            <p key={r.id} className="flex justify-between text-[10px]">
              <span className="truncate text-neutral-400">{r.name}</span>
              <span className="ml-1 shrink-0 font-mono text-neutral-600">{r.rating}</span>
            </p>
          )) ?? <p className="text-[10px] text-neutral-600">No roster data</p>}
        </div>
        {/* P2 roster */}
        <div>
          <p className={`text-[10px] font-bold ${!p1Won ? "text-amber-400" : "text-neutral-500"}`}>
            {m.p2} {!p1Won && "✓"}
            {p2Entry?.team_rating ? <span className="ml-1 font-normal text-neutral-600">{p2Entry.team_rating}</span> : null}
          </p>
          {p2Entry?.roster?.map((r) => (
            <p key={r.id} className="flex justify-between text-[10px]">
              <span className="truncate text-neutral-400">{r.name}</span>
              <span className="ml-1 shrink-0 font-mono text-neutral-600">{r.rating}</span>
            </p>
          )) ?? <p className="text-[10px] text-neutral-600">No roster data</p>}
        </div>
      </div>
    </div>
  );
}

export default function WeeklyTournament() {
  const { user } = useAuth();
  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [previous, setPrevious] = useState<Tournament | null>(null);
  const [loading, setLoading] = useState(true);
  const [expandedMatch, setExpandedMatch] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/tournament");
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (!cancelled) {
          setTournament(data.tournament);
          setPrevious(data.previous);
        }
      } catch { /* silent */ }
      if (!cancelled) setLoading(false);
    })();
    return () => { cancelled = true; };
  }, []);

  if (loading) return null;

  const alreadyEntered = tournament?.entries?.some((e) => e.user_id === user?.id);
  const entryCount = tournament?.entries?.length ?? 0;

  function handleEnter() {
    window.location.href = "/tournament";
  }

  return (
    <div className="w-full space-y-3">
      {/* This week's tournament */}
      {tournament && (
        <div className="rounded-xl border border-purple-500/30 bg-purple-500/5 px-4 py-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-purple-400/60">Weekly Tournament</p>
              <p className="mt-1 text-sm font-bold text-white">{tournament.pool_name}</p>
            </div>
            <div className="text-right">
              <p className="font-mono text-lg font-extrabold text-purple-400">
                {entryCount}/8
              </p>
              <p className="text-[10px] text-neutral-500">
                {tournament.status === "resolved" ? "Complete" : `${entryCount} entered · ends Sun`}
              </p>
            </div>
          </div>

          {/* Entry grid — 4 columns × 2 rows = 8 slots */}
          <div className="mt-2 grid grid-cols-4 gap-1">
            {Array.from({ length: 8 }).map((_, i) => {
              const entry = tournament.entries[i];
              if (entry) {
                return (
                  <Link
                    key={i}
                    href={`/profile/${entry.user_id}`}
                    className={`truncate rounded-full px-2 py-1 text-center text-[10px] font-semibold transition hover:brightness-125 ${
                      entry.user_id === user?.id
                        ? "bg-purple-500/20 text-purple-300"
                        : "bg-neutral-800 text-neutral-400 hover:text-neutral-200"
                    }`}
                  >
                    {entry.display_name}
                  </Link>
                );
              }
              return (
                <span
                  key={i}
                  className="truncate rounded-full border border-dashed border-neutral-700 px-2 py-1 text-center text-[10px] text-neutral-600"
                >
                  Open
                </span>
              );
            })}
          </div>

          {/* Prize line */}
          <p className="mt-2 text-[10px] text-neutral-600">
            🏆 {COINS.TOURNAMENT_1ST} · 🥈 {COINS.TOURNAMENT_2ND} · 🥉 {COINS.TOURNAMENT_3RD} · 4th-8th {COINS.TOURNAMENT_5TH} coins
          </p>

          {/* Enter button */}
          {tournament.status === "open" && user && !alreadyEntered && (
            <button
              onClick={handleEnter}
              className="mt-3 w-full rounded-lg bg-purple-500 py-2.5 text-center text-sm font-bold text-white transition hover:bg-purple-400"
            >
              Enter Tournament
            </button>
          )}

          {tournament.status === "open" && user && alreadyEntered && (
            <div className="mt-2 text-center">
              <p className="text-xs font-semibold text-purple-300">You&rsquo;re in! Adjust your bids anytime before it closes.</p>
              <button
                onClick={handleEnter}
                className="mt-1.5 rounded-lg border border-purple-500/30 px-3 py-1.5 text-xs font-semibold text-purple-300 transition hover:bg-purple-500/10"
              >
                Adjust Bids
              </button>
            </div>
          )}

          {tournament.status === "open" && !user && (
            <p className="mt-2 text-center text-[11px] text-neutral-500">Sign in to enter</p>
          )}

          {/* Resolved bracket */}
          {tournament.status === "resolved" && tournament.bracket && (
            <div className="mt-3 space-y-1.5">
              {tournament.winner_name && (
                <p className="text-center text-sm font-bold text-amber-400">🏆 {tournament.winner_name}</p>
              )}
              <div className="space-y-1">
                {[3, 2, 1].map((round) => {
                  const label = round === 3 ? "Final" : round === 2 ? "Semis" : "Quarters";
                  const matches = tournament.bracket!.filter((m) => m.round === round);
                  return matches.length > 0 ? (
                    <div key={round}>
                      <p className="text-[10px] font-bold uppercase text-neutral-600">{label}</p>
                      {matches.map((m, i) => {
                        const key = `${round}-${i}`;
                        const isExpanded = expandedMatch === key;
                        return (
                          <div key={i}>
                            <button
                              onClick={() => setExpandedMatch(isExpanded ? null : key)}
                              className="w-full text-left text-[11px] text-neutral-400 transition hover:text-neutral-200"
                            >
                              <span className={m.winner === m.p1 ? "text-white font-semibold" : ""}>{m.p1}</span>
                              {" vs "}
                              <span className={m.winner === m.p2 ? "text-white font-semibold" : ""}>{m.p2}</span>
                              <span className="text-neutral-600"> · {m.score}</span>
                              <span className="ml-1 text-[9px] text-neutral-700">{isExpanded ? "▲" : "▼"}</span>
                            </button>
                            {isExpanded && <MatchDetail t={tournament} m={m} />}
                          </div>
                        );
                      })}
                    </div>
                  ) : null;
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Last week's results */}
      {previous?.status === "resolved" && previous.winner_name && (
        <div className="rounded-xl border border-neutral-800 bg-neutral-900/60 px-4 py-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-neutral-500">Last Week&rsquo;s Tournament</p>
              <p className="mt-0.5 text-xs text-neutral-600">{previous.pool_name}</p>
            </div>
            <p className="text-sm font-bold text-amber-400">🏆 {previous.winner_name}</p>
          </div>
        </div>
      )}
    </div>
  );
}
