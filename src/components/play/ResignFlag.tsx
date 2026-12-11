"use client";

import { useState } from "react";
import Icon from "@/components/ui/Icon";
import ResignConfirm from "./ResignConfirm";

/**
 * A white flag in the bottom-right corner (above the chat button where there is
 * one): tap it to resign, after a confirmation that says what it costs.
 */
export default function ResignFlag({
  what,
  onResign,
  aboveChat = false,
}: {
  /** What resigning does, for the confirmation. */
  what: string;
  /** Resigns; the flag stays busy until it's done. */
  onResign: () => Promise<void> | void;
  /** Sit above a chat button in the same corner. */
  aboveChat?: boolean;
}) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setConfirming(true)}
        aria-label="Resign"
        title="Resign"
        className={`fixed right-4 z-float flex h-12 w-12 items-center justify-center rounded-full border border-neutral-700 bg-neutral-900/90 text-xl text-white shadow-lg backdrop-blur transition hover:border-neutral-500 hover:bg-neutral-800 active:scale-95 ${
          aboveChat
            ? "bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))]"
            : "bottom-[calc(1rem+env(safe-area-inset-bottom,0px))]"
        }`}
      >
        <Icon name="flag" />
      </button>
      {confirming && (
        <ResignConfirm
          what={what}
          busy={busy}
          onClose={() => setConfirming(false)}
          onResign={() => {
            setBusy(true);
            void Promise.resolve(onResign()).finally(() => {
              setBusy(false);
              setConfirming(false);
            });
          }}
        />
      )}
    </>
  );
}
