"use client";

import { useEffect } from "react";
import { trackFirstDraftShown } from "@/data/track";
import { firstDraftCoach, type CoachLine } from "@/domain/draft/firstDraft";
import type { DraftState } from "@/domain/draft/draft";

const TONE: Record<CoachLine["tone"], { box: string; title: string }> = {
  start: { box: "border-brand-500/40 bg-brand-500/10", title: "text-brand-400" },
  won: { box: "border-emerald-500/40 bg-emerald-500/10", title: "text-emerald-400" },
  lost: { box: "border-red-500/40 bg-red-500/10", title: "text-red-300" },
  even: { box: "border-neutral-700 bg-neutral-900", title: "text-neutral-300" },
  place: { box: "border-sky-500/40 bg-sky-500/10", title: "text-sky-300" },
};

/**
 * A guest's first draft: one line of coaching above the board in place of a how-to-play popup (firstDraftCoach),
 * saying how the auction works, then after each sale who got him, for what, and what's left to spend on whom.
 * Read out when it changes. Its first showing is when the guest first sees the board (trackFirstDraftShown).
 */
export default function FirstDraftCoach({ draft }: { draft: DraftState }) {
  useEffect(() => trackFirstDraftShown(), []);
  const line = firstDraftCoach(draft);
  if (!line) return null;
  const tone = TONE[line.tone];
  return (
    <div role="status" className={`rounded-2xl border px-4 py-3 ${tone.box}`}>
      <p className={`text-2xs font-bold uppercase tracking-widest ${tone.title}`}>{line.title}</p>
      <p className="mt-1 text-sm leading-snug text-neutral-200">{line.text}</p>
    </div>
  );
}
