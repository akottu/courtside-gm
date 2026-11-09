"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import SiteHeader from "@/components/SiteHeader";
import SealedListForm from "@/components/SealedListForm";
import { useAuth } from "@/lib/AuthContext";
import { supabase } from "@/lib/supabase";
import type { SealedBid } from "@/lib/pvp";
import type { Player } from "@/lib/types";

interface TourneyPlayer {
  id: number;
  name: string;
  number: number;
  rating: number;
  positions: string[];
  teams: string[];
  era: string;
  accolades: string[];
  categories: string[];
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
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<SealedBid[] | null>(null);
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
          // Randomize order — pure scouting, no rating-sorted hints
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

  // Convert TourneyPlayer[] to Player[] for SealedListForm (hide ratings by setting them all to 0)
  const poolForForm: Player[] = useMemo(() =>
    players.map((p) => ({
      id: p.id,
      name: p.name,
      number: p.number,
      rating: 0, // Hidden — the form won't show ratings when they're 0
      positions: p.positions,
      teams: p.teams,
      era: p.era,
      accolades: p.accolades ?? [],
      categories: p.categories ?? [],
    })),
  [players]);

  async function handleSubmit(list: SealedBid[]) {
    if (!user || !supabase) return;
    setSubmitting(true);
    setError(null);

    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData?.session?.access_token;
    if (!token) { setError("Not signed in"); setSubmitting(false); return; }

    try {
      const res = await fetch("/api/tournament", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          bids: list.map((b) => ({ playerId: b.player_id, amount: b.passed ? 0 : b.amount })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed");
      } else {
        setSubmitted(list);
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
              onClick={() => { setResult(null); setSubmitted(null); }}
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
          <p className="mt-1 text-xs text-neutral-600">Ratings hidden · random order · pure scouting</p>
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

        {user && status === "open" && poolForForm.length > 0 && (
          <SealedListForm
            pool={poolForForm}
            opponent="the field"
            busy={submitting}
            submitted={submitted}
            onSubmit={handleSubmit}
            tieRule="Highest bid wins each player. Ties are a coin flip."
          />
        )}

        {error && <p className="text-center text-xs text-red-400">{error}</p>}
      </main>
    </>
  );
}
