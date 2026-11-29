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
          className="flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-400 transition hover:bg-emerald-500/20"
        >
          <Icon name="check" /> Friends
        </button>
        {showRemove && (
          <button
            onClick={() => void handleRemove()}
            disabled={busy}
            className="absolute right-0 top-full mt-1 z-popover rounded-lg border border-red-500/30 bg-neutral-900 px-3 py-1.5 text-xs font-semibold text-red-400 shadow-lg transition hover:bg-red-500/10"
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
        className="rounded-lg border border-neutral-700 bg-neutral-800 px-3 py-1.5 text-xs font-semibold text-neutral-500 cursor-default"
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
        className="rounded-lg border border-brand-500/30 bg-brand-500/10 px-3 py-1.5 text-xs font-bold text-brand-400 transition hover:bg-brand-500/20"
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
      className="rounded-lg border border-brand-500/30 bg-brand-500/10 px-3 py-1.5 text-xs font-bold text-brand-400 transition hover:bg-brand-500/20 disabled:opacity-50"
    >
      {busy ? "Sending…" : "Add friend"}
    </button>
  );
}
