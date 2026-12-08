import { downhillCap, type DraftState } from "@/domain/draft/draft";

/**
 * Downhill head-to-head: the cap on your next bid, kept in view during the draft.
 */
export default function ModeRuleNote({ state }: { state: DraftState }) {
  // Downhill: the most you can bid right now (what the mode is, the Rules button says).
  if (!state.downhill) return null;
  const last = state.downhill.user;
  const text =
    last === null ? "Your first bid can be anything." : `Most you can bid now: $${downhillCap(state, "user")}.`;
  return (
    <p className="rounded-xl border border-amber-500/30 bg-amber-500/5 px-4 py-2.5 text-sm text-amber-200">{text}</p>
  );
}
