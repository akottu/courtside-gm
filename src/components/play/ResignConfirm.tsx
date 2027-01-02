"use client";

import { useId } from "react";
import Icon from "@/components/ui/Icon";
import Modal from "@/components/ui/Modal";

/** "Resign this game?": what it costs, and Resign or Keep playing. */
export default function ResignConfirm({
  what,
  busy,
  onResign,
  onClose,
}: {
  /** What resigning does, in a sentence ("kajusk wins the match. It counts as a loss."). */
  what: string;
  busy: boolean;
  onResign: () => void;
  onClose: () => void;
}) {
  const id = useId();
  return (
    <Modal labelledBy={id} onClose={busy ? () => {} : onClose}>
      <div className="flex flex-col gap-4 rounded-2xl border border-line bg-panel-deep p-5 text-center shadow-2xl">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white text-2xl text-neutral-950">
          <Icon name="flag" />
        </span>
        <h2 id={id} className="text-lg font-extrabold text-ink">
          Resign this game?
        </h2>
        <p className="text-sm text-ink-muted">{what}</p>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="min-h-11 rounded-xl border border-line-strong bg-panel text-sm font-bold text-ink-soft transition hover:bg-panel-raised disabled:opacity-50"
          >
            Keep playing
          </button>
          <button
            type="button"
            onClick={onResign}
            disabled={busy}
            className="min-h-11 rounded-xl bg-danger-fill text-sm font-bold text-ink transition hover:bg-danger-fill-bright disabled:opacity-60"
          >
            {busy ? "Resigning…" : "Resign"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
