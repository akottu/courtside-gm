import Icon from "@/components/ui/Icon";
import type { DraftState } from "@/domain/draft/draft";

/** Mulligan's strip above the board: mulligans each side has left, and the last one called. */
export default function MulliganStatus({ draft, opponent = "CPU" }: { draft: DraftState; opponent?: string }) {
  const m = draft.mulligan;
  if (!m) return null;
  return (
    <div className="rounded-xl border border-sky-400/20 bg-sky-400/5 px-4 py-2.5 text-center text-xs text-sky-100">
      <p className="flex flex-wrap justify-center gap-x-3 gap-y-0.5 font-mono">
        <span>
          <Icon name="replay" /> Your mulligan{" "}
          <span className="font-bold text-white">{m.left.user > 0 ? "ready" : "used"}</span>
        </span>
        <span className="text-neutral-400">
          {opponent}&rsquo;s {m.left.cpu > 0 ? "ready" : "used"}
        </span>
      </p>
    </div>
  );
}
