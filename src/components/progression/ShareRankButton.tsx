"use client";

import { useId, useState } from "react";
import { trackShare } from "@/data/track";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { btnOutline } from "@/components/ui";
import Icon from "@/components/ui/Icon";
import Modal from "@/components/ui/Modal";
import CopyFallback from "@/components/ui/CopyFallback";

/**
 * A board card's share button: the GM's place, result and power with a link to play the same board
 * (rankShareText). The phone's share sheet when there is one, else the clipboard; if the clipboard is
 * blocked, a box to copy it by hand.
 */
export default function ShareRankButton({ text, url }: { text: string; url: string }) {
  const { copied, failed, copy } = useCopyToClipboard();
  const [showFallback, setShowFallback] = useState(false);
  const titleId = useId();

  async function share() {
    trackShare("rank");
    const nav = typeof navigator !== "undefined" ? navigator : null;
    if (nav?.share) {
      try {
        await nav.share({ text, url });
        return;
      } catch {
        // Dismissed the sheet or it isn't allowed here: copy instead.
      }
    }
    if (!(await copy(`${text} ${url}`))) setShowFallback(true);
  }

  return (
    <>
      <button
        onClick={() => void share()}
        aria-label={copied ? "Copied your rank" : "Share your rank"}
        title="Share your rank"
        className={`${btnOutline} min-h-[46px] px-3`}
      >
        <Icon name={copied ? "check" : "share"} className="text-base" />
      </button>
      {showFallback && failed && (
        <Modal labelledBy={titleId} onClose={() => setShowFallback(false)}>
          <div className="flex flex-col gap-3 rounded-2xl border border-neutral-800 bg-neutral-950 p-5">
            <h2 id={titleId} className="text-base font-bold text-white">
              Share your rank
            </h2>
            <CopyFallback text={failed} label="Copy this and paste it in the chat" />
            <button onClick={() => setShowFallback(false)} className={btnOutline}>
              Done
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
