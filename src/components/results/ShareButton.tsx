"use client";

import { trackShare } from "@/data/track";
import CopyFallback from "@/components/ui/CopyFallback";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";

const SITE = "https://www.courtsidegm.com";

/**
 * Shares a result as a link whose preview is a card of it (see /share).
 * Uses the phone's share sheet when there is one, else copies to the clipboard.
 */
export default function ShareButton({
  params,
  text,
  label = "Share result",
  className = "",
  gameId,
}: {
  params: Record<string, string | number>;
  text: string;
  label?: string;
  className?: string;
  gameId?: string | null;
}) {
  const { copied, failed, copy } = useCopyToClipboard();
  // If we have a game ID, use the game share page; otherwise fall back to param-based share
  const url = gameId
    ? `${SITE}/game/${gameId}`
    : `${SITE}/share?${new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])).toString()}`;

  async function share() {
    trackShare("score");
    const nav = typeof navigator !== "undefined" ? navigator : null;
    if (nav?.share) {
      try {
        await nav.share({ text, url });
        return;
      } catch {
        // Dismissed the sheet; fall through to copying.
      }
    }
    await copy(`${text} ${url}`);
  }

  if (failed) return <CopyFallback text={url} label="Copy this link" />;
  return (
    <button
      onClick={() => void share()}
      className={`rounded-xl border border-amber-500/50 bg-amber-500/10 px-4 py-2.5 text-sm font-bold text-amber-300 transition hover:bg-amber-500/20 ${className}`}
    >
      {copied ? "Copied! Paste it in the chat" : label}
    </button>
  );
}

/** "LeBron, Shaq, Bird" style: the lineup ids in roster order. */
export function lineupIds(roster: ({ player: { id: number } } | null)[]): string {
  return roster.flatMap((e) => (e ? [e.player.id] : [])).join(",");
}
