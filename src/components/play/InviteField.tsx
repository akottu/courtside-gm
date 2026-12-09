"use client";

import Avatar from "@/components/ui/Avatar";
import Icon from "@/components/ui/Icon";
import PlayerSearch from "@/components/social/PlayerSearch";
import { useFriends } from "@/hooks/useFriends";
import type { Invitee } from "@/hooks/useFriendGame";

/** How many friends are offered as one-tap invites under the search. */
const QUICK_FRIENDS = 6;

/**
 * Who you're inviting to a friend game, on New game: the people picked so far
 * (tap × to drop one), your friends to add with a tap, and a search for any
 * GM. Up to `max` (one for a head-to-head). Nobody picked: the game gets a
 * link to send instead.
 */
export default function InviteField({
  invitees,
  max,
  meId,
  onInvite,
  onRemove,
}: {
  invitees: Invitee[];
  max: number;
  meId: string;
  onInvite: (p: Invitee) => void;
  onRemove: (id: string) => void;
}) {
  const { friends } = useFriends();
  const full = invitees.length >= max;
  const picked = new Set(invitees.map((p) => p.id));
  const friendIds = new Set(friends.map((f) => f.friend_id));
  const quick = friends.filter((f) => !picked.has(f.friend_id)).slice(0, QUICK_FRIENDS);
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">
        {max === 1 ? "Who are you challenging?" : "Who are you inviting?"}
      </p>
      {invitees.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Invited">
          {invitees.map((p) => (
            <li
              key={p.id}
              className="flex items-center gap-1.5 rounded-full border border-pink-400/40 bg-pink-400/10 py-1 pl-1 pr-2 text-sm font-semibold text-white"
            >
              <Avatar name={p.display_name} url={p.avatar_url} size={22} />
              <span className="max-w-[10rem] truncate">{p.display_name}</span>
              <button
                type="button"
                onClick={() => onRemove(p.id)}
                aria-label={`Don't invite ${p.display_name}`}
                className="ml-0.5 text-neutral-400 hover:text-white"
              >
                <Icon name="close" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {!full && (
        <>
          <PlayerSearch
            label={max === 1 ? "Challenge a GM by name or username" : "Invite GMs by name or username"}
            placeholder="Search by name or username…"
            excludeId={meId}
            limit={10}
            order={(players) =>
              [...players]
                .filter((p) => !picked.has(p.id))
                .sort((a, b) => Number(friendIds.has(b.id)) - Number(friendIds.has(a.id)))
            }
            badge={(p) => (friendIds.has(p.id) ? "Friend" : null)}
            onPick={onInvite}
            inputClassName="w-full rounded-xl border border-neutral-800 bg-neutral-950 px-3 py-2.5 text-[16px] text-white placeholder-neutral-500 outline-none focus:border-pink-400/50"
          />
          {quick.length > 0 && (
            <div className="flex flex-wrap gap-1.5" aria-label="Your friends">
              {quick.map((f) => (
                <button
                  key={f.friend_id}
                  type="button"
                  onClick={() =>
                    onInvite({
                      id: f.friend_id,
                      display_name: f.display_name,
                      avatar_url: f.avatar_url,
                      username: null,
                    })
                  }
                  className="flex items-center gap-1.5 rounded-full border border-neutral-800 py-1 pl-1 pr-2.5 text-xs font-semibold text-neutral-300 transition hover:border-pink-400/50 hover:text-white"
                >
                  <Avatar name={f.display_name} url={f.avatar_url} size={20} />
                  <span className="max-w-[8rem] truncate">{f.display_name}</span>
                  <Icon name="add" />
                </button>
              ))}
            </div>
          )}
        </>
      )}
      <p className="text-xs text-neutral-500">
        {invitees.length === 0
          ? "Leave it empty to get a link to send instead."
          : max === 1
            ? "They get a notification to accept or decline."
            : "Each gets a notification to accept or decline. Open seats can still join by link."}
      </p>
    </div>
  );
}
