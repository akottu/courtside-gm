"use client";

import Icon from "@/components/ui/Icon";
import { invitesOf } from "@/domain/pvp/groupInvites";

/**
 * A waiting group's invites: who it's waiting on to accept (and who said no),
 * and, for someone invited who hasn't taken a seat, Accept or Decline.
 */
export default function GroupInvites({
  invited: raw,
  userId,
  seated,
  busy,
  onAccept,
  onDecline,
}: {
  /** The game's `invited` column. */
  invited: unknown;
  userId: string | null;
  /** Whether this viewer already has a seat. */
  seated: boolean;
  busy: boolean;
  onAccept: () => void;
  onDecline: () => void;
}) {
  const invited = invitesOf(raw);
  if (invited.length === 0) return null;
  const mine = !seated && userId ? invited.find((i) => i.id === userId && !i.declined) : undefined;
  // Everyone else still to answer (you're asked above, not listed).
  const waiting = invited.filter((i) => !i.declined && i.id !== mine?.id);
  const declined = invited.filter((i) => i.declined);
  return (
    <section
      aria-label="Invites"
      className="flex w-full flex-col gap-2 rounded-xl border border-neutral-800 bg-neutral-900/40 px-4 py-3 text-left"
    >
      {mine && (
        <div className="flex flex-col gap-2.5 border-b border-neutral-800 pb-3">
          <p className="text-sm font-bold text-white">You&rsquo;re invited. Take a seat?</p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={onAccept}
              className="min-h-11 rounded-xl bg-brand-500 text-sm font-extrabold text-neutral-950 transition hover:bg-brand-400 disabled:opacity-60"
            >
              Accept
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onDecline}
              className="min-h-11 rounded-xl border border-neutral-700 text-sm font-bold text-neutral-300 transition hover:border-neutral-500 hover:text-white disabled:opacity-60"
            >
              Decline
            </button>
          </div>
        </div>
      )}
      {waiting.length > 0 && (
        <p className="text-sm text-neutral-300">
          <Icon name="schedule" className="text-brand-400" /> Invited:{" "}
          <span className="font-semibold text-white">{waiting.map((i) => i.name).join(", ")}</span>
          <span className="text-neutral-500"> · waiting for them to accept</span>
        </p>
      )}
      {declined.length > 0 && (
        <p className="text-xs text-neutral-500">
          Declined: <span className="text-neutral-400">{declined.map((i) => i.name).join(", ")}</span>
        </p>
      )}
    </section>
  );
}
