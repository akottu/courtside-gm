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
          className="flex items-center gap-1.5 text-sm font-semibold text-neutral-400 transition hover:text-brand-300"
        >
          <Icon name="share" /> More ways to share
        </button>
      ) : (
        <button
          onClick={openMenu}
          className="flex items-center gap-2 rounded-xl border border-brand-500/50 bg-brand-500/10 px-4 py-2.5 text-sm font-bold text-brand-300 transition hover:bg-brand-500/20"
        >
          <Icon name="share" /> Share
        </button>
      )}
      {open && (
        <Modal labelledBy={titleId} onClose={() => setOpen(false)}>
          <div className="flex flex-col gap-3 rounded-2xl border border-neutral-800 bg-neutral-950 p-5">
            <h2 id={titleId} className="text-base font-bold text-white">
              Share this result
            </h2>
            <div className="flex flex-col gap-2 [&>*]:w-full">{children}</div>
            <button
              onClick={() => setOpen(false)}
              className="mt-1 text-sm font-semibold text-neutral-400 transition hover:text-white"
            >
              Close
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
