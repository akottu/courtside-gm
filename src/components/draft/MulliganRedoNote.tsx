import Icon from "@/components/ui/Icon";
import type { DraftState } from "@/domain/draft/draft";

const bid = (amount: number | null) => (amount === null ? "pass" : `$${amount}`);

/** Over the player who's back up after a mulligan: who called it, and both first bids. */
export default function MulliganRedoNote({ draft, opponent = "CPU" }: { draft: DraftState; opponent?: string }) {
  const last = draft.mulligan?.last;
  if (!last || draft.phase !== "bidding" || draft.currentPlayer?.id !== last.player.id) return null;
  return (
    <p className="w-full animate-pop rounded-xl border border-sky-400/40 bg-sky-400/10 px-4 py-2 text-center text-xs text-sky-100">
      <Icon name="replay" /> {last.by === "user" ? "You called your mulligan" : `${opponent} called its mulligan`}:
      he&rsquo;s back up. First bids: you{" "}
      <span className="font-money font-bold text-white">{bid(last.first.user)}</span>, {opponent}{" "}
      <span className="font-money font-bold text-white">{bid(last.first.cpu)}</span>.
    </p>
  );
}
