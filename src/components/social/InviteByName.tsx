"use client";

import { trackShare } from "@/data/track";
import { useEffect, useRef, useState } from "react";
import PlayerSearch from "@/components/social/PlayerSearch";
import { useAuth } from "@/hooks/AuthContext";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { useFriends } from "@/hooks/useFriends";
import { useNotifications } from "@/hooks/useNotifications";
import type { ProfileMatch } from "@/hooks/useProfileSearch";

const SHOWN = 6;
const INVITED_MS = 3000;

/**
 * Inline search to invite a player by display name or username.
 * Friends appear first, then other players. "Invite" copies the link
 * AND sends an in-app notification to the target player.
 */
export default function InviteByName({
  matchLink,
  onInvite,
}: {
  matchLink: string;
  /** Sends the invite another way (a group lobby keeps it on the game); by default, an in-app notification. */
  onInvite?: (targetId: string) => void;
}) {
  const { user } = useAuth();
  const { friends } = useFriends();
  const { sendInvite } = useNotifications();
  const { copy } = useCopyToClipboard();
  const [invited, setInvited] = useState<Set<string>>(new Set());
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  if (!user) return null;

  const friendIds = new Set(friends.map((f) => f.friend_id));
  const friendsFirst = (players: ProfileMatch[]) =>
    [...players].sort((a, b) => Number(friendIds.has(b.id)) - Number(friendIds.has(a.id))).slice(0, SHOWN);

  function handleInvite(targetId: string) {
    // The link goes on the clipboard too; if the browser blocks that, the in-app invite still goes.
    void copy(matchLink);
    trackShare("invite");
    // In-app invite; the server writes the wording and link.
    if (onInvite) onInvite(targetId);
    else void sendInvite(targetId, new URL(matchLink).pathname);

    setInvited((prev) => new Set(prev).add(targetId));
    timers.current.push(
      setTimeout(() => {
        setInvited((prev) => {
          const next = new Set(prev);
          next.delete(targetId);
          return next;
        });
      }, INVITED_MS),
    );
  }

  return (
    <div className="w-full">
      <PlayerSearch
        label="Invite by name or username"
        placeholder="Invite by name or username…"
        excludeId={user.id}
        limit={10}
        order={friendsFirst}
        badge={(p) => (friendIds.has(p.id) ? "Friend" : null)}
        action={(p) => (
          <button
            onClick={() => handleInvite(p.id)}
            className="rounded-lg bg-accent-fill/10 px-2.5 py-1 text-2xs font-bold text-accent transition hover:bg-accent-fill/20"
          >
            {invited.has(p.id) ? "Invited!" : "Invite"}
          </button>
        )}
      />
    </div>
  );
}
