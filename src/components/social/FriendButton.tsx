"use client";

import Icon from "@/components/ui/Icon";
import { useState } from "react";
import { useFriends } from "@/hooks/useFriends";
import { useAuth } from "@/hooks/AuthContext";

/**
 * Friend action button for a user's profile.
 * Shows different states: Add Friend, Pending, Accept, Friends, Remove.
 */
export default function FriendButton({ targetId }: { targetId: string }) {
  const { user } = useAuth();
  const { sendRequest, acceptRequest, removeFriend, statusWith } = useFriends();
  const [busy, setBusy] = useState(false);
  const [showRemove, setShowRemove] = useState(false);

  if (!user || user.id === targetId) return null;

  const rel = statusWith(targetId);

  async function handleAdd() {
    setBusy(true);
    await sendRequest(targetId);
    setBusy(false);
  }

  async function handleAccept() {
    if (!rel.friendshipId) return;
    setBusy(true);
    await acceptRequest(rel.friendshipId);
    setBusy(false);
  }

  async function handleRemove() {
    if (!rel.friendshipId) return;
    setBusy(true);
    await removeFriend(rel.friendshipId);
    setBusy(false);
    setShowRemove(false);
  }

  if (rel.status === "accepted") {
    return (
      <div className="relative">
        <button
          onClick={() => setShowRemove(!showRemove)}
          className="flex items-center gap-1.5 rounded-lg border border-success-line/30 bg-success-fill/10 px-3 py-1.5 text-xs font-semibold text-success transition hover:bg-success-fill/20"
        >
          <Icon name="check" /> Friends
        </button>
        {showRemove && (
          <button
            onClick={() => void handleRemove()}
            disabled={busy}
            className="absolute right-0 top-full mt-1 z-popover rounded-lg border border-danger-line/30 bg-panel px-3 py-1.5 text-xs font-semibold text-danger shadow-lg transition hover:bg-danger-fill/10"
          >
            Remove friend
          </button>
        )}
      </div>
    );
  }

  if (rel.status === "pending_outgoing") {
    return (
      <button
        disabled
        className="rounded-lg border border-line-strong bg-panel-raised px-3 py-1.5 text-xs font-semibold text-ink-faint cursor-default"
      >
        Request sent
      </button>
    );
  }

  if (rel.status === "pending_incoming") {
    return (
      <button
        onClick={() => void handleAccept()}
        disabled={busy}
        className="rounded-lg border border-accent-line/30 bg-accent-fill/10 px-3 py-1.5 text-xs font-bold text-accent transition hover:bg-accent-fill/20"
      >
        Accept request
      </button>
    );
  }

  // status === "none"
  return (
    <button
      onClick={() => void handleAdd()}
      disabled={busy}
      className="rounded-lg border border-accent-line/30 bg-accent-fill/10 px-3 py-1.5 text-xs font-bold text-accent transition hover:bg-accent-fill/20 disabled:opacity-50"
    >
      {busy ? "Sending…" : "Add friend"}
    </button>
  );
}
