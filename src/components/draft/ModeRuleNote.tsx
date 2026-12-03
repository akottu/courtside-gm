import { downhillCap, type DraftState } from "@/domain/draft/draft";

/**
 * The one rule that makes a head-to-head mode different, kept in view during
 * the draft: Second Price, Downhill (with your cap right now) or Package Deal.
 */
export default function ModeRuleNote({ state }: { state: DraftState }) {
  let text: string | null = null;
  if (state.secondPrice) text = "Second Price: the top bid wins, but pays the other bid.";
  else if (state.downhill) {
    const last = state.downhill.user;
    text =
      last === null
        ? "Downhill: every bid must be lower than your last one. Your first bid can be anything."
        : `Downhill: every bid must be lower than your last one. Most you can bid now: $${downhillCap(state, "user")}.`;
  } else if (state.packages)
    text = "Package Deal: each bid buys a pair. When the draft ends, your weakest fit is cut and the best five play.";
  if (!text) return null;
  return (
    <p className="rounded-xl border border-violet-500/30 bg-violet-500/5 px-4 py-2.5 text-sm text-violet-200">{text}</p>
  );
}
