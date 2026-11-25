"use client";

import { trackShare } from "@/lib/track";
import { useState } from "react";
import Avatar from "@/components/Avatar";
import { useAuth } from "@/lib/AuthContext";
import { useFriends } from "@/lib/useFriends";
import { useNotifications } from "@/lib/useNotifications";
import { supabase } from "@/lib/supabase";

interface SearchResult {
  id: string;
  display_name: string;
  avatar_url: string | null;
  username: string | null;
  isFriend?: boolean;
}

/**
 * Inline search to invite a player by display name or username.
 * Friends appear first, then other players. "Invite" copies the link
 * AND sends an in-app notification to the target player.
 */
export default function InviteByName({
  matchLink,
}: {
  matchLink: string;
  matchCode?: string;
}) {
  const { user, displayName } = useAuth();
  const { friends } = useFriends();
  const { sendNotification } = useNotifications();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [invited, setInvited] = useState<Set<string>>(new Set());

  if (!user) return null;

  const friendIds = new Set(friends.map((f) => f.friend_id));

  async function handleSearch(q: string) {
    setQuery(q);
    if (!supabase || q.trim().length < 2) {
      setResults([]);
      return;
    }
    const trimmed = q.trim();

    const { data } = await supabase
      .from("profiles")
      .select("id, display_name, avatar_url, username")
      .or(`display_name.ilike.%${trimmed}%,username.ilike.%${trimmed}%`)
      .neq("id", user!.id)
      .limit(10);

    const all = ((data ?? []) as SearchResult[]).map((r) => ({
      ...r,
      isFriend: friendIds.has(r.id),
    }));

    // Friends first, then everyone else
    all.sort((a, b) => {
      if (a.isFriend && !b.isFriend) return -1;
      if (!a.isFriend && b.isFriend) return 1;
      return 0;
    });

    setResults(all.slice(0, 6));
  }

  async function handleInvite(targetId: string) {
    // Copy link to clipboard
    void navigator.clipboard?.writeText(matchLink);
    trackShare("invite");

    // Send in-app notification to the target player
    const myName = displayName ?? "Someone";
    // Extract match path from full URL for the link
    const path = matchLink.replace(/^https?:\/\/[^/]+/, "");
    void sendNotification(
      targetId,
      "match_invite",
      `${myName} invited you to a draft`,
      "Tap to join the game",
      path
    );

    setInvited((prev) => new Set(prev).add(targetId));
    setTimeout(() => {
      setInvited((prev) => {
        const next = new Set(prev);
        next.delete(targetId);
        return next;
      });
    }, 3000);
  }

  return (
    <div className="w-full">
      <div className="relative">
        <input
          type="text"
          placeholder="Invite by name or username…"
          value={query}
          onChange={(e) => void handleSearch(e.target.value)}
          className="w-full rounded-xl border border-neutral-800 bg-neutral-900/60 px-3 py-2 text-[16px] text-white placeholder-neutral-600 outline-none focus:border-amber-500/50"
        />
        {results.length > 0 && query.trim().length >= 2 && (
          <div className="absolute left-0 right-0 top-full z-20 mt-1 rounded-xl border border-neutral-700 bg-neutral-900 shadow-xl overflow-hidden">
            {results.map((r) => (
              <div
                key={r.id}
                className="flex w-full items-center gap-2.5 px-3 py-2 hover:bg-neutral-800/50"
              >
                <Avatar name={r.display_name} url={r.avatar_url} size={26} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-white">
                    {r.display_name}
                    {r.isFriend && (
                      <span className="ml-1.5 text-[9px] font-bold text-emerald-400/60 uppercase">Friend</span>
                    )}
                  </p>
                  {r.username && (
                    <p className="truncate text-[10px] text-neutral-500">@{r.username}</p>
                  )}
                </div>
                <button
                  onClick={() => void handleInvite(r.id)}
                  className="shrink-0 rounded-lg bg-amber-500/10 px-2.5 py-1 text-[11px] font-bold text-amber-400 transition hover:bg-amber-500/20"
                >
                  {invited.has(r.id) ? "Invited!" : "Invite"}
                </button>
              </div>
            ))}
          </div>
        )}
        {query.trim().length >= 2 && results.length === 0 && (
          <div className="absolute left-0 right-0 top-full z-20 mt-1 rounded-xl border border-neutral-700 bg-neutral-900 px-3 py-2.5 text-center text-xs text-neutral-500 shadow-xl">
            No players found
          </div>
        )}
      </div>
    </div>
  );
}
