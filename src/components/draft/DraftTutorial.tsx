"use client";

import { EmojiIcon } from "@/components/ui/Icon";
import { useEffect, useState } from "react";
import Modal from "@/components/ui/Modal";
import { ROSTER_SIZE, STARTING_BUDGET } from "@/domain/types";
import { SERIES_GAMES } from "@/domain/simulation/simulation";

const STORAGE_KEY = "courtside-gm-tutorial-seen";

export default function DraftTutorial() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    try {
      if (!localStorage.getItem(STORAGE_KEY)) {
        setShow(true);
      }
    } catch {
      // Private browsing or storage blocked — skip tutorial
    }
  }, []);

  if (!show) return null;

  function dismiss() {
    setShow(false);
    try {
      localStorage.setItem(STORAGE_KEY, "1");
    } catch {
      // Ignore storage errors
    }
  }

  return (
    <Modal labelledBy="draft-tutorial-title" onClose={dismiss}>
      <div className="w-full animate-pop rounded-2xl border border-brand-500/50 bg-neutral-950 p-6 shadow-2xl">
        <h2
          id="draft-tutorial-title"
          className="text-center text-xs font-bold uppercase tracking-widest text-brand-400"
        >
          How to Play
        </h2>

        <div className="mt-5 flex flex-col gap-4">
          <Step num={1} emoji="💰" title="Bid on players">
            Players appear one at a time. You and your opponent both place blind bids — highest bid wins the player.
          </Step>
          <Step num={2} emoji="📊" title="Manage your budget">
            You have ${STARTING_BUDGET} for {ROSTER_SIZE} roster spots. Spend big on a star and you might not be able to
            afford the rest.
          </Step>
          <Step num={3} emoji="🏆" title="Win the series">
            After the draft, your lineup plays a best-of-{SERIES_GAMES} series against the CPU. Higher-rated teams have
            the edge.
          </Step>
        </div>

        <button
          onClick={dismiss}
          className="mt-6 w-full rounded-xl bg-brand-500 py-3 text-base font-bold text-black transition hover:bg-brand-400 active:scale-[0.98]"
        >
          Got it — start drafting
        </button>
      </div>
    </Modal>
  );
}

function Step({ emoji, title, children }: { num?: number; emoji: string; title: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-500/15 text-base">
        <EmojiIcon emoji={emoji} className="text-brand-400" />
      </div>
      <div>
        <p className="text-sm font-bold text-white">{title}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-neutral-400">{children}</p>
      </div>
    </div>
  );
}
