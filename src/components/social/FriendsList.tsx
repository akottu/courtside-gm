"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import Icon from "@/components/ui/Icon";
import { useState } from "react";
import Link from "next/link";
import Avatar from "@/components/ui/Avatar";
import ChallengeButton from "@/components/results/ChallengeButton";
import { useFriends, type FriendRow } from "@/hooks/useFriends";
import { useAuth } from "@/hooks/AuthContext";
import PlayerSearch from "./PlayerSearch";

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
          {f.gm_title && <p className="truncate font-nickname text-3xs text-neutral-500 uppercase">{f.gm_title}</p>}
        </div>
      </Link>
      <div className="flex items-center gap-1.5 shrink-0">
        {onAccept && (
          <button
            onClick={onAccept}
            disabled={busy}
            className="rounded-lg bg-brand-500/20 px-2.5 py-1 text-2xs font-bold text-brand-400 transition hover:bg-brand-500/30"
          >
            Accept
          </button>
        )}
        {onDecline && (
          <button
            onClick={onDecline}
            disabled={busy}
            className="rounded-lg bg-neutral-800 px-2.5 py-1 text-2xs font-semibold text-neutral-500 transition hover:text-red-400"
          >
            Decline
          </button>
        )}
        {onRemove && (
          <button
            onClick={onRemove}
            disabled={busy}
            className="text-3xs text-neutral-600 hover:text-red-400 transition"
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
  const [expanded, setExpanded] = useState(defaultExpanded);

  if (!user) return null;

  async function handleSend(targetId: string) {
    setBusy(true);
    await sendRequest(targetId);
    setBusy(false);
  }

  return (
    <section className="w-full">
      <button onClick={() => setExpanded(!expanded)} className="flex w-full items-center justify-between">
        <Eyebrow as="h2" size="lg" className="text-brand-400">
          Friends{friends.length > 0 ? ` (${friends.length})` : ""}
          {incoming.length > 0 && (
            <span className="ml-2 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-3xs font-bold text-white align-middle">
              {incoming.length}
            </span>
          )}
        </Eyebrow>
        <span className="text-xs text-neutral-600">
          <Icon name={expanded ? "keyboard_arrow_up" : "keyboard_arrow_down"} />
        </span>
      </button>

      {expanded && (
        <div className="mt-3 space-y-3">
          {/* Search to add friends */}
          <div className="relative">
            <PlayerSearch
              label="Search players to add as friends"
              placeholder="Search by name to add friends…"
              excludeId={user.id}
              action={(r, clear) => {
                const alreadyFriend = friends.some((f) => f.friend_id === r.id);
                const alreadyPending =
                  outgoing.some((f) => f.friend_id === r.id) || incoming.some((f) => f.friend_id === r.id);
                return alreadyFriend ? (
                  <span className="text-3xs font-semibold text-emerald-400">
                    Friends <Icon name="check" />
                  </span>
                ) : alreadyPending ? (
                  <span className="text-3xs font-semibold text-neutral-500">Pending</span>
                ) : (
                  <button
                    onClick={() => void handleSend(r.id).then(clear)}
                    disabled={busy}
                    className="rounded-lg bg-brand-500/20 px-2 py-0.5 text-3xs font-bold text-brand-400"
                  >
                    Add
                  </button>
                );
              }}
            />
          </div>

          {/* Incoming requests */}
          {incoming.length > 0 && (
            <div>
              <Eyebrow size="xs" className="mb-1.5 text-neutral-500">
                Friend requests
              </Eyebrow>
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
              <Eyebrow size="xs" className="mb-1.5 text-neutral-500">
                Sent requests
              </Eyebrow>
              <div className="space-y-1">
                {outgoing.map((f) => (
                  <div key={f.friendship_id} className="flex items-center gap-2 rounded-lg bg-neutral-900/30 px-3 py-2">
                    <Avatar name={f.display_name} url={f.avatar_url} size={24} />
                    <span className="text-xs text-neutral-400">{f.display_name}</span>
                    <span className="ml-auto text-3xs text-neutral-600">Pending</span>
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
