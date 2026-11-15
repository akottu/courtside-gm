"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Avatar from "@/components/Avatar";
import { useAuth } from "@/lib/AuthContext";
import { matchAction } from "@/lib/matchClient";
import { supabase } from "@/lib/supabase";

interface SearchResult {
  id: string;
  display_name: string;
  avatar_url: string | null;
  username: string | null;
}

/**
 * Search for a player by display name or username and instantly challenge them.
 * Creates a private 1v1 match and navigates to it.
 */
export default function ChallengeByName() {
  const { user } = useAuth();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!user) return null;

  async function handleSearch(q: string) {
    setQuery(q);
    setError(null);
    if (!supabase || q.trim().length < 2) {
      setResults([]);
      return;
    }
    // Search by display_name or username
    const trimmed = q.trim();
    const { data } = await supabase
      .from("profiles")
      .select("id, display_name, avatar_url, username")
      .or(`display_name.ilike.%${trimmed}%,username.ilike.%${trimmed}%`)
      .neq("id", user!.id)
      .limit(5);
    setResults((data ?? []) as SearchResult[]);
  }

  async function handleChallenge() {
    setBusy(true);
    setError(null);

    const pools = ["modern-day", "legends", "fan-favorites", "goat-debate"];
    const category = pools[Math.floor(Math.random() * pools.length)];

    const result = await matchAction({
      op: "create",
      category,
      format: "sealed",
      visibility: "private",
    });

    if (!result.ok) {
      setError(result.error);
      setBusy(false);
      return;
    }

    const matchId = result.data.id as string;
    router.push(`/match/${matchId}`);
  }

  return (
    <div className="w-full rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4">
      <p className="mb-2 text-[11px] font-bold uppercase tracking-widest text-neutral-500">
        Challenge a player
      </p>
      <div className="relative">
        <input
          type="text"
          placeholder="Search by name or username…"
          value={query}
          onChange={(e) => void handleSearch(e.target.value)}
          className="w-full rounded-xl border border-neutral-800 bg-neutral-950 px-3 py-2.5 text-[16px] text-white placeholder-neutral-500 outline-none focus:border-amber-500/50"
        />
        {results.length > 0 && query.trim().length >= 2 && (
          <div className="absolute left-0 right-0 top-full z-20 mt-1 rounded-xl border border-neutral-700 bg-neutral-900 shadow-xl overflow-hidden">
            {results.map((r) => (
              <button
                key={r.id}
                onClick={() => void handleChallenge()}
                disabled={busy}
                className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left transition hover:bg-neutral-800/60 disabled:opacity-50"
              >
                <Avatar name={r.display_name} url={r.avatar_url} size={28} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-white">{r.display_name}</p>
                  {r.username && (
                    <p className="truncate text-[10px] text-neutral-500">@{r.username}</p>
                  )}
                </div>
                <span className="shrink-0 rounded-lg bg-amber-500/10 px-2.5 py-1 text-[11px] font-bold text-amber-400">
                  {busy ? "Creating…" : "Challenge"}
                </span>
              </button>
            ))}
          </div>
        )}
        {query.trim().length >= 2 && results.length === 0 && (
          <div className="absolute left-0 right-0 top-full z-20 mt-1 rounded-xl border border-neutral-700 bg-neutral-900 px-3 py-3 text-center text-xs text-neutral-500 shadow-xl">
            No players found
          </div>
        )}
      </div>
      {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
    </div>
  );
}
