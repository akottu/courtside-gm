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

interface SubmitResult {
  humanCount: number;
  totalEntries: number;
  status: string;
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
  const [previousBids, setPreviousBids] = useState<SealedBid[] | null>(null);
  const [submitResult, setSubmitResult] = useState<SubmitResult | null>(null);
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
          setPlayers(data.players ?? []);
          setPoolName(data.pool?.name ?? "");
          setEntryCount(data.tournament?.entries?.length ?? 0);
          setStatus(data.tournament?.status ?? "open");

          // Extract user's previous bids if they already submitted
          if (user && data.tournament?.entries) {
            const myEntry = (data.tournament.entries as { user_id: string; bids?: { playerId: number; amount: number }[] }[])
              .find((e) => e.user_id === user.id);
            if (myEntry?.bids) {
              setPreviousBids(myEntry.bids.map((b) => ({
                player_id: b.playerId,
                passed: b.amount === 0,
                amount: b.amount,
              })));
            }
          }
        }
      } catch { /* silent */ }
      if (!cancelled) setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [user]);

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

    const { getAccessToken } = await import("@/lib/getAccessToken");
    const token = await getAccessToken();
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
        setSubmitResult({ humanCount: data.humanCount, totalEntries: data.totalEntries, status: data.status });
        setEntryCount(data.totalEntries);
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

  // Confirmation screen after submitting
  if (submitResult) {
    const allHuman = submitResult.status === "resolved";
    return (
      <>
        <SiteHeader />
        <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center gap-6 px-5 py-10">
          <div className="text-center">
            <p className="text-4xl">🔒</p>
            <h1 className="mt-3 text-2xl font-extrabold text-white">Bids Locked In!</h1>
            <p className="mt-2 text-sm text-neutral-400">{poolName}</p>
          </div>

          <div className="w-full rounded-xl border border-purple-500/30 bg-purple-500/5 px-4 py-4 text-center">
            {allHuman ? (
              <>
                <p className="text-sm font-bold text-purple-300">All 8 entries are in — the draft has resolved!</p>
                <p className="mt-1 text-xs text-neutral-400">Head home to see the bracket results.</p>
              </>
            ) : (
              <>
                <p className="text-sm font-bold text-purple-300">
                  {submitResult.humanCount} player{submitResult.humanCount !== 1 ? "s" : ""} entered so far
                </p>
                <p className="mt-1 text-xs text-neutral-400">
                  The draft resolves once all 8 human entries are in, or Sunday midnight EST with CPU fill-ins.
                  Your roster is determined by how your bids stack up against everyone else&rsquo;s.
                </p>
              </>
            )}
          </div>

          <div className="flex w-full gap-3">
            <button
              onClick={() => { setSubmitResult(null); setSubmitted(null); setPreviousBids(submitted); }}
              className="flex-1 rounded-xl border border-neutral-700 bg-neutral-800 py-3 text-sm font-bold text-neutral-300 transition hover:bg-neutral-700"
            >
              Adjust Bids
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
          <p className="mt-1 text-xs text-neutral-600">Ratings hidden · bids due Sunday midnight EST</p>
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
            initialBids={previousBids}
          />
        )}

        {error && <p className="text-center text-xs text-red-400">{error}</p>}
      </main>
    </>
  );
}
