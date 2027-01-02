"use client";

import { useId, useState, type ReactNode } from "react";
import Modal from "@/components/ui/Modal";
import Icon from "@/components/ui/Icon";
import { trackShareMenuOpened } from "@/data/track";

/**
 * One Share button for a result. It opens the ways to share it, passed in as
 * `children`: a video for a story, a picture, a link, the score as text.
 */
export default function ShareMenu({
  children,
  quiet = false,
}: {
  children: ReactNode;
  /** A small text button ("More ways to share") under a bigger ask, instead of the Share button. */
  quiet?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  function openMenu() {
    setOpen(true);
    trackShareMenuOpened();
  }
  return (
    <>
      {quiet ? (
        <button
          onClick={openMenu}
          className="flex items-center gap-1.5 text-sm font-semibold text-ink-muted transition hover:text-accent-soft"
        >
          <Icon name="share" /> More ways to share
        </button>
      ) : (
        <button
          onClick={openMenu}
          className="flex items-center gap-2 rounded-xl border border-accent-line/50 bg-accent-fill/10 px-4 py-2.5 text-sm font-bold text-accent-soft transition hover:bg-accent-fill/20"
        >
          <Icon name="share" /> Share
        </button>
      )}
      {open && (
        <Modal labelledBy={titleId} onClose={() => setOpen(false)}>
          <div className="flex flex-col gap-3 rounded-2xl border border-line bg-panel-deep p-5">
            <h2 id={titleId} className="text-base font-bold text-ink">
              Share this result
            </h2>
            <div className="flex flex-col gap-2 [&>*]:w-full">{children}</div>
            <button
              onClick={() => setOpen(false)}
              className="mt-1 text-sm font-semibold text-ink-muted transition hover:text-ink"
            >
              Close
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
