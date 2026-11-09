"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import SiteHeader from "@/components/SiteHeader";
import { useAuth } from "@/lib/AuthContext";
import { supabase } from "@/lib/supabase";

const BUDGET = 25;

interface TourneyPlayer {
  id: number;
  name: string;
  number: number;
  rating: number;
  positions: string[];
  teams: string[];
  era: string;
}

interface RosterPlayer {
  id: number;
  name: string;
  rating: number;
  position: string;
}

export default function TournamentPage() {
  const router = useRouter();
  const { user, loading: authLoading, signInWithGoogle } = useAuth();
  const [players, setPlayers] = useState<TourneyPlayer[]>([]);
  const [poolName, setPoolName] = useState("");
  const [entryCount, setEntryCount] = useState(0);
  const [status, setStatus] = useState<string>("open");
  const [bids, setBids] = useState<Record<number, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ roster: RosterPlayer[]; teamRating: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/tournament");
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (!cancelled) {
          // Randomize order — no sorting by rating, pure scouting
          const shuffled = [...(data.players ?? [])];
          for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
          }
          setPlayers(shuffled);
          setPoolName(data.pool?.name ?? "");
          setEntryCount(data.tournament?.entries?.length ?? 0);
          setStatus(data.tournament?.status ?? "open");
        }
      } catch { /* silent */ }
      if (!cancelled) setLoading(false);
    })();
    return () => { cancelled = true; };
  }, []);

  const totalBid = useMemo(() => Object.values(bids).reduce((s, v) => s + v, 0), [bids]);
  const remaining = BUDGET - totalBid;

  const setBid = useCallback((playerId: number, amount: number) => {
    setBids((prev) => {
      // Allow overbidding — you won't win every player, so total bids can exceed budget
      const clamped = Math.max(0, Math.min(BUDGET, amount));
      const next = { ...prev, [playerId]: clamped };
      if (clamped === 0) delete next[playerId];
      return next;
    });
  }, []);

  async function handleSubmit() {
    if (!user || !supabase) return;
    setSubmitting(true);
    setError(null);

    const bidList = players.map((p) => ({
      playerId: p.id,
      amount: bids[p.id] ?? 0,
    }));

    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData?.session?.access_token;
    if (!token) { setError("Not signed in"); setSubmitting(false); return; }

    try {
      const res = await fetch("/api/tournament", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ bids: bidList }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed");
      } else {
        setResult({ roster: data.roster, teamRating: data.teamRating });
        setEntryCount(data.entries);
        setStatus(data.status);
      }
    } catch {
      setError("Something went wrong");
    }
    setSubmitting(false);
  }

  if (loading) {
    return (
      <>
        <SiteHeader />
        <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center gap-6 px-5 py-10">
          <p className="text-neutral-500">Loading tournament...</p>
        </main>
      </>
    );
  }

  // Result screen after submitting
  if (result) {
    return (
      <>
        <SiteHeader />
        <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center gap-6 px-5 py-10">
          <div className="text-center">
            <h1 className="text-2xl font-extrabold text-white">Tournament Entry Submitted!</h1>
            <p className="mt-2 text-sm text-neutral-400">{poolName} · {entryCount}/8 entered</p>
          </div>

          <div className="w-full rounded-xl border border-amber-500/30 bg-amber-500/5 px-4 py-4">
            <p className="text-center text-xs font-bold uppercase tracking-widest text-amber-500/60">Your Roster</p>
            <p className="mt-1 text-center font-mono text-3xl font-extrabold text-amber-400">{result.teamRating}</p>
            <p className="text-center text-xs text-neutral-500">Team Rating</p>
            <div className="mt-4 space-y-2">
              {result.roster.map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-lg bg-neutral-900/60 px-3 py-2">
                  <div>
                    <span className="text-sm font-bold text-white">{p.name}</span>
                    <span className="ml-2 text-xs text-neutral-500">{p.position}</span>
                  </div>
                  <span className="font-mono text-sm font-bold text-amber-400">{p.rating}</span>
                </div>
              ))}
              {result.roster.length === 0 && (
                <p className="text-center text-sm text-neutral-500">No players won — try different bid allocation</p>
              )}
            </div>
          </div>

          <div className="flex w-full gap-3">
            <button
              onClick={() => { setResult(null); setBids({}); }}
              className="flex-1 rounded-xl border border-neutral-700 bg-neutral-800 py-3 text-sm font-bold text-neutral-300 transition hover:bg-neutral-700"
            >
              Try Again
            </button>
            <button
              onClick={() => router.push("/")}
              className="flex-1 rounded-xl bg-amber-500 py-3 text-sm font-bold text-black transition hover:bg-amber-400"
            >
              Home
            </button>
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center gap-6 px-5 py-10">
        <div className="text-center">
          <h1 className="text-2xl font-extrabold text-white">Weekly Tournament</h1>
          <p className="mt-1 text-sm text-neutral-400">{poolName} · {entryCount}/8 entered</p>
        </div>

        {!user && !authLoading && (
          <div className="w-full rounded-xl border border-amber-500/30 bg-amber-500/5 px-5 py-4 text-center">
            <p className="text-sm font-semibold text-amber-300">Sign in to enter the tournament</p>
            <button
              onClick={() => void signInWithGoogle()}
              className="mt-3 rounded-lg bg-amber-500 px-4 py-2 text-sm font-bold text-black transition hover:bg-amber-400"
            >
              Sign in with Google
            </button>
          </div>
        )}

        {status !== "open" && (
          <div className="w-full rounded-xl border border-neutral-800 bg-neutral-900/60 px-4 py-4 text-center">
            <p className="text-sm text-neutral-400">This week&rsquo;s tournament is {status === "resolved" ? "complete" : "full"}.</p>
          </div>
        )}

        {user && status === "open" && (
          <>
            {/* Budget bar */}
            <div className="sticky top-0 z-10 w-full rounded-xl border border-neutral-800 bg-neutral-900/95 px-4 py-3 backdrop-blur">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-sm font-bold text-white">Budget $25</span>
                  <span className="ml-2 text-xs text-neutral-500">Total bids: ${totalBid}</span>
                </div>
                <span className="text-[11px] text-neutral-400">
                  {totalBid > BUDGET ? `$${totalBid - BUDGET} over — drops if you win too many` : `$${remaining} unallocated`}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-neutral-800">
                <div
                  className={`h-full rounded-full transition-all ${totalBid > BUDGET ? "bg-purple-500" : "bg-amber-500"}`}
                  style={{ width: `${Math.min(100, (Math.min(totalBid, BUDGET) / BUDGET) * 100)}%` }}
                />
              </div>
              <p className="mt-1 text-[11px] text-neutral-500">
                Overbid encouraged — you won&rsquo;t win every player. If wins exceed $25, later ones drop.
              </p>
            </div>

            {/* Player list */}
            <div className="w-full space-y-2">
              {players.map((p) => {
                const bid = bids[p.id] ?? 0;
                return (
                  <div
                    key={p.id}
                    className={`rounded-xl border px-4 py-3 transition ${
                      bid > 0 ? "border-amber-500/30 bg-amber-500/5" : "border-neutral-800 bg-neutral-900/60"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-white">{p.name}</span>
                          <span className="text-xs text-neutral-500">#{p.number}</span>
                        </div>
                        <p className="text-[11px] text-neutral-500">
                          {p.positions.join("/")} · {p.teams[0]} · {p.era}
                        </p>
                      </div>
                    </div>
                    <div className="mt-2 flex items-center gap-3">
                      <button
                        onClick={() => setBid(p.id, bid - 1)}
                        disabled={bid <= 0}
                        className="h-8 w-8 rounded-lg border border-neutral-700 bg-neutral-800 text-sm font-bold text-neutral-400 transition hover:bg-neutral-700 disabled:opacity-30"
                      >
                        −
                      </button>
                      <div className="flex-1">
                        <input
                          type="range"
                          min={0}
                          max={BUDGET}
                          value={bid}
                          onChange={(e) => setBid(p.id, parseInt(e.target.value))}
                          className="w-full accent-amber-500"
                        />
                      </div>
                      <span className={`w-8 text-center font-mono text-sm font-bold ${bid > 0 ? "text-amber-400" : "text-neutral-600"}`}>
                        ${bid}
                      </span>
                      <button
                        onClick={() => setBid(p.id, bid + 1)}
                        disabled={remaining <= 0}
                        className="h-8 w-8 rounded-lg border border-neutral-700 bg-neutral-800 text-sm font-bold text-neutral-400 transition hover:bg-neutral-700 disabled:opacity-30"
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Submit */}
            <div className="sticky bottom-4 w-full">
              <button
                onClick={() => void handleSubmit()}
                disabled={submitting}
                className="w-full rounded-xl bg-purple-500 py-3.5 text-sm font-bold text-white shadow-lg transition hover:bg-purple-400 disabled:opacity-50"
              >
                {submitting ? "Submitting..." : `Submit Sealed List${totalBid > 0 ? ` ($${totalBid} in bids)` : ""}`}
              </button>
              {error && <p className="mt-2 text-center text-xs text-red-400">{error}</p>}
            </div>
          </>
        )}
      </main>
    </>
  );
}
