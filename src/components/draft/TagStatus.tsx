import Icon from "@/components/ui/Icon";
import type { DraftState } from "@/domain/draft/draft";

/**
 * Franchise Tag's strip above the board (and on the results): your tag, the
 * other GM's (secret until his player is sold), and what each tagged player
 * went for.
 */
export default function TagStatus({ draft, opponent = "CPU" }: { draft: DraftState; opponent?: string }) {
  const tags = draft.tags;
  if (!tags || tags.user === null || tags.cpu === null) return null;
  const nameOf = (id: number) => draft.pool.find((p) => p.id === id)?.name ?? "?";
  const theirsSold = draft.history.some((h) => h.player.id === tags.cpu && h.winner);
  const sales = draft.history.filter((h) => h.tagged);
  return (
    <div className="flex flex-col gap-0.5 rounded-xl border border-amber-400/20 bg-amber-400/5 px-4 py-2.5 text-center text-xs text-amber-100">
      <p className="flex flex-wrap justify-center gap-x-3 gap-y-0.5">
        <span>
          <Icon name="loyalty" /> Your tag: <span className="font-bold text-white">{nameOf(tags.user)}</span>
        </span>
        <span className="text-neutral-400">
          {opponent}&rsquo;s tag:{" "}
          {theirsSold ? <span className="font-bold text-neutral-200">{nameOf(tags.cpu)}</span> : "secret"}
        </span>
      </p>
      {draft.phase === "bidding" && draft.currentPlayer?.id === tags.user && (
        <p className="font-bold text-amber-300">He&rsquo;s your tag: win him and you pay half your bid.</p>
      )}
      {sales.map((h) => (
        <p key={h.round} className="font-mono text-2xs text-neutral-400">
          {h.player.name} ({h.winner === "user" ? "you" : opponent}): bid ${h.tagged!.bid}, paid ${h.tagged!.price}
          {h.tagged!.price < h.tagged!.bid ? ", half for his tagger" : ""}
          {h.tagged!.price > h.tagged!.bid ? ", double: the other GM's tag" : ""}
        </p>
      ))}
    </div>
  );
}
