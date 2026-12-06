"use client";

import { createContext, useContext, useState } from "react";
import Icon from "@/components/ui/Icon";
import Modal from "@/components/ui/Modal";
import { groupRules } from "@/domain/modes/groupRules";
import { modeInfo } from "@/components/home/modeInfo";

/** The group game's mode, for the Rules button on every screen of it. */
export const GroupModeContext = createContext<string | null>(null);

/**
 * A small Rules button for a group game's screens: how the mode plays, in a
 * dialog. The game opens straight into play; the rules are a tap away.
 * Nothing for a mode without written steps.
 */
export default function ModeRulesButton({ mode }: { mode?: string | null }) {
  const fromPage = useContext(GroupModeContext);
  const id = mode ?? fromPage;
  const steps = groupRules(id);
  const [open, setOpen] = useState(false);
  if (!steps || !id) return null;
  const name = modeInfo(id)?.name ?? "This mode";
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-9 items-center gap-1.5 self-end rounded-full border border-neutral-800 px-3 text-xs font-semibold text-neutral-400 transition hover:border-neutral-600 hover:text-white"
      >
        <Icon name="help" /> Rules
      </button>
      {open && (
        <Modal labelledBy="mode-rules-h" onClose={() => setOpen(false)}>
          <div className="flex flex-col gap-4 p-5">
            <h2 id="mode-rules-h" className="text-lg font-extrabold text-white">
              How {name} plays
            </h2>
            <ol className="flex flex-col gap-3">
              {steps.map((s, i) => (
                <li key={s.title} className="flex gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-neutral-800 text-xs font-black text-white">
                    {i + 1}
                  </span>
                  <div>
                    <p className="text-sm font-bold text-white">{s.title}</p>
                    <p className="text-sm text-neutral-400">{s.text}</p>
                  </div>
                </li>
              ))}
            </ol>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="min-h-11 rounded-xl border border-neutral-700 text-sm font-bold text-neutral-200 hover:bg-white/5"
            >
              Got it
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
