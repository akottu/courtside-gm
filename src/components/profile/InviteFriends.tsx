"use client";

import { useAuth } from "@/hooks/AuthContext";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { trackShare } from "@/data/track";
import { INVITE_COPY, inviteUrl } from "@/domain/progression/referrals";
import CopyFallback from "@/components/ui/CopyFallback";

/** Your invite link: coins for you and the friend once they finish a game. */
export default function InviteFriends() {
  const { user, profile } = useAuth();
  const { copied, failed, copy } = useCopyToClipboard();
  if (!user) return null;
  const link = inviteUrl(window.location.origin, profile?.username ?? user.id);

  return (
    <div className="rounded-xl border border-brand-500/30 bg-brand-500/5 px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-white">Invite friends</p>
          <p className="text-2xs text-neutral-400">
            When a friend signs up from your link and finishes a game, you get {INVITE_COPY.you} coins and they get{" "}
            {INVITE_COPY.friend}. Counts for up to {INVITE_COPY.max} friends.
          </p>
        </div>
        <button
          onClick={() => {
            void copy(link).then((ok) => ok && trackShare("invite"));
          }}
          className="shrink-0 rounded-lg border border-brand-500/50 bg-brand-500/10 px-3 py-2 text-xs font-bold text-brand-300 transition hover:bg-brand-500/20"
        >
          {copied ? "Copied!" : "Copy link"}
        </button>
      </div>
      {failed && (
        <div className="mt-2">
          <CopyFallback text={failed} label="Copy your invite link" />
        </div>
      )}
    </div>
  );
}
