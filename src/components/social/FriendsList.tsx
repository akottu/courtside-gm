"use client";

import Icon from "@/components/ui/Icon";
import { useState } from "react";
import Link from "next/link";
import Avatar from "@/components/ui/Avatar";
import ChallengeButton from "@/components/results/ChallengeButton";
import { useFriends, type FriendRow } from "@/hooks/useFriends";
import { useAuth } from "@/hooks/AuthContext";
import { supabase } from "@/data/supabase";

function FriendCard({
  f,
  onAccept,
  onDecline,
  onRemove,
  busy,
}: {
  f: FriendRow;
  onAccept?: () => void;
  onDecline?: () => void;
  onRemove?: () => void;
  busy: boolean;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-neutral-800 bg-neutral-900/50 px-3 py-2.5">
      <Link href={`/profile/${f.friend_id}`} className="flex items-center gap-2.5 min-w-0 flex-1">
        <Avatar name={f.display_name} url={f.avatar_url} size={32} />
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-white">{f.display_name}</p>
          {f.gm_title && <p className="truncate text-[10px] text-neutral-500 uppercase">{f.gm_title}</p>}
        </div>
      </Link>
      <div className="flex items-center gap-1.5 shrink-0">
        {onAccept && (
          <button
            onClick={onAccept}
            disabled={busy}
            className="rounded-lg bg-amber-500/20 px-2.5 py-1 text-[11px] font-bold text-amber-400 transition hover:bg-amber-500/30"
          >
            Accept
          </button>
        )}
        {onDecline && (
          <button
            onClick={onDecline}
            disabled={busy}
            className="rounded-lg bg-neutral-800 px-2.5 py-1 text-[11px] font-semibold text-neutral-500 transition hover:text-red-400"
          >
            Decline
          </button>
        )}
        {onRemove && (
          <button
            onClick={onRemove}
            disabled={busy}
            className="text-[10px] text-neutral-600 hover:text-red-400 transition"
            aria-label="Remove"
          >
            <Icon name="close" />
          </button>
        )}
        {f.status === "accepted" && <ChallengeButton targetId={f.friend_id} />}
      </div>
    </div>
  );
}

/**
 * Friends list section for the user's own profile.
 * Shows accepted friends, incoming requests, and a search to add friends.
 */
export default function FriendsList({ defaultExpanded = false }: { defaultExpanded?: boolean } = {}) {
  const { user } = useAuth();
  const { friends, incoming, outgoing, acceptRequest, declineRequest, removeFriend, sendRequest } = useFriends();
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState<{ id: string; display_name: string; avatar_url: string | null }[]>(
    [],
  );
  const [expanded, setExpanded] = useState(defaultExpanded);

  if (!user) return null;

  async function handleSearch(q: string) {
    setSearch(q);
    if (!supabase || q.trim().length < 2) {
      setSearchResults([]);
      return;
    }
    const { data } = await supabase
      .from("profiles")
      .select("id, display_name, avatar_url")
      .ilike("display_name", `%${q.trim()}%`)
      .neq("id", user!.id)
      .limit(5);
    setSearchResults((data ?? []) as { id: string; display_name: string; avatar_url: string | null }[]);
  }

  async function handleSend(targetId: string) {
    setBusy(true);
    await sendRequest(targetId);
    setSearch("");
    setSearchResults([]);
    setBusy(false);
  }

  return (
    <section className="w-full">
      <button onClick={() => setExpanded(!expanded)} className="flex w-full items-center justify-between">
        <h2 className="text-sm font-bold uppercase tracking-widest text-amber-400">
          Friends{friends.length > 0 ? ` (${friends.length})` : ""}
          {incoming.length > 0 && (
            <span className="ml-2 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white align-middle">
              {incoming.length}
            </span>
          )}
        </h2>
        <span className="text-xs text-neutral-600">
          <Icon name={expanded ? "keyboard_arrow_up" : "keyboard_arrow_down"} />
        </span>
      </button>

      {expanded && (
        <div className="mt-3 space-y-3">
          {/* Search to add friends */}
          <div className="relative">
            <input
              type="text"
              placeholder="Search by name to add friends…"
              aria-label="Search players to add as friends"
              value={search}
              onChange={(e) => void handleSearch(e.target.value)}
              className="w-full rounded-xl border border-neutral-800 bg-neutral-900/60 px-3 py-2 text-[16px] text-white placeholder-neutral-500 outline-none focus:border-amber-500/50"
            />
            {searchResults.length > 0 && (
              <div className="absolute left-0 right-0 top-full z-20 mt-1 rounded-xl border border-neutral-700 bg-neutral-900 shadow-xl">
                {searchResults.map((r) => {
                  const alreadyFriend = friends.some((f) => f.friend_id === r.id);
                  const alreadyPending =
                    outgoing.some((f) => f.friend_id === r.id) || incoming.some((f) => f.friend_id === r.id);
                  return (
                    <div key={r.id} className="flex items-center gap-2 px-3 py-2 hover:bg-neutral-800/50">
                      <Avatar name={r.display_name} url={r.avatar_url} size={24} />
                      <span className="flex-1 text-sm text-white">{r.display_name}</span>
                      {alreadyFriend ? (
                        <span className="text-[10px] text-emerald-400 font-semibold">
                          Friends <Icon name="check" />
                        </span>
                      ) : alreadyPending ? (
                        <span className="text-[10px] text-neutral-500 font-semibold">Pending</span>
                      ) : (
                        <button
                          onClick={() => void handleSend(r.id)}
                          disabled={busy}
                          className="rounded-lg bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-400"
                        >
                          Add
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Incoming requests */}
          {incoming.length > 0 && (
            <div>
              <p className="mb-1.5 text-[10px] font-bold uppercase tracking-widest text-neutral-500">Friend requests</p>
              <div className="space-y-1.5">
                {incoming.map((f) => (
                  <FriendCard
                    key={f.friendship_id}
                    f={f}
                    busy={busy}
                    onAccept={async () => {
                      setBusy(true);
                      await acceptRequest(f.friendship_id);
                      setBusy(false);
                    }}
                    onDecline={async () => {
                      setBusy(true);
                      await declineRequest(f.friendship_id);
                      setBusy(false);
                    }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Friends list */}
          {friends.length > 0 ? (
            <div className="space-y-1.5">
              {friends.map((f) => (
                <FriendCard
                  key={f.friendship_id}
                  f={f}
                  busy={busy}
                  onRemove={async () => {
                    setBusy(true);
                    await removeFriend(f.friendship_id);
                    setBusy(false);
                  }}
                />
              ))}
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-neutral-800 py-4 text-center text-xs text-neutral-600">
              No friends yet. Search above to add someone!
            </p>
          )}

          {/* Outgoing requests */}
          {outgoing.length > 0 && (
            <div>
              <p className="mb-1.5 text-[10px] font-bold uppercase tracking-widest text-neutral-500">Sent requests</p>
              <div className="space-y-1">
                {outgoing.map((f) => (
                  <div key={f.friendship_id} className="flex items-center gap-2 rounded-lg bg-neutral-900/30 px-3 py-2">
                    <Avatar name={f.display_name} url={f.avatar_url} size={24} />
                    <span className="text-xs text-neutral-400">{f.display_name}</span>
                    <span className="ml-auto text-[10px] text-neutral-600">Pending</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
