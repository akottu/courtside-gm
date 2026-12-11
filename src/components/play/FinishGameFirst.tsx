"use client";

import { useId, useState } from "react";
import type { ActiveGame } from "@/hooks/activeGame";
import Icon from "@/components/ui/Icon";
import Modal from "@/components/ui/Modal";

/** "Blacktop", "Weekly Challenge": what the unfinished game is called in a sentence. */
export const gameName = (game: Pick<ActiveGame, "label">) => game.label.replace(/^the /, "");

/**
 * "Finish your game first": a game against the CPU is unfinished, so another
 * can't start. Resume it, or (unless it's a solo run) resign it.
 */
export default function FinishGameFirst({
  game,
  onResume,
  onResign,
  onClose,
  closeLabel,
}: {
  game: ActiveGame;
  onResume: () => void;
  /** Resigns it (saved as a loss); the box stays busy until it's done. */
  onResign: () => Promise<void>;
  onClose: () => void;
  /** The way out without resuming ("Back home" on a game page, "Not now" elsewhere). */
  closeLabel: string;
}) {
  const id = useId();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const name = gameName(game);
  return (
    <Modal labelledBy={id} onClose={busy ? () => {} : onClose}>
      <div className="flex flex-col gap-4 rounded-2xl border border-neutral-800 bg-neutral-950 p-5 text-center shadow-2xl">
        <h2 id={id} className="text-lg font-extrabold text-white">
          {confirming ? `Resign your ${name} game?` : "Finish your game first"}
        </h2>
        <p className="text-sm text-neutral-400">
          {confirming
            ? "It counts as a loss on your rating against that CPU, and it pays no coins."
            : game.solo
              ? `Your ${name} draft isn't finished. Finish it before starting another game.`
              : `Your ${name} game isn't finished. Finish it, or resign it, before starting another game.`}
        </p>
        {confirming ? (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setConfirming(false)}
              disabled={busy}
              className="min-h-11 rounded-xl border border-neutral-700 bg-neutral-900 text-sm font-bold text-neutral-200 transition hover:bg-neutral-800 disabled:opacity-50"
            >
              Back
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setBusy(true);
                void onResign().finally(() => setBusy(false));
              }}
              className="min-h-11 rounded-xl bg-red-500 text-sm font-bold text-white transition hover:bg-red-400 disabled:opacity-60"
            >
              {busy ? "Resigning…" : "Resign"}
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onResume}
              className="min-h-11 rounded-xl bg-brand-500 text-sm font-bold text-neutral-950 transition hover:bg-brand-400"
            >
              <Icon name="play_arrow" /> Resume {name}
            </button>
            {!game.solo && (
              <button
                type="button"
                onClick={() => setConfirming(true)}
                className="min-h-11 rounded-xl border border-neutral-700 bg-neutral-900 text-sm font-bold text-neutral-200 transition hover:border-red-500/40 hover:text-red-300"
              >
                <Icon name="flag" /> Resign it
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-10 text-sm font-semibold text-neutral-400 hover:text-neutral-200"
            >
              {closeLabel}
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
}
