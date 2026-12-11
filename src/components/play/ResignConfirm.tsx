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
      <div className="flex flex-col gap-4 rounded-2xl border border-neutral-800 bg-neutral-950 p-5 text-center shadow-2xl">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white text-2xl text-neutral-950">
          <Icon name="flag" />
        </span>
        <h2 id={id} className="text-lg font-extrabold text-white">
          Resign this game?
        </h2>
        <p className="text-sm text-neutral-400">{what}</p>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="min-h-11 rounded-xl border border-neutral-700 bg-neutral-900 text-sm font-bold text-neutral-200 transition hover:bg-neutral-800 disabled:opacity-50"
          >
            Keep playing
          </button>
          <button
            type="button"
            onClick={onResign}
            disabled={busy}
            className="min-h-11 rounded-xl bg-red-500 text-sm font-bold text-white transition hover:bg-red-400 disabled:opacity-60"
          >
            {busy ? "Resigning…" : "Resign"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
