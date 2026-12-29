import Icon from "@/components/ui/Icon";
import { btnOutline, btnPrimary } from "@/components/ui";
import type { DraftState } from "@/domain/draft/draft";
import { MULLIGAN_COUNT } from "@/domain/modes/mulligan";

/**
 * Mulligan's choice: the other side just won a player you bid on, and you can
 * call your mulligan to cancel the sale and bid on him again. `onDecide` is
 * missing while the other side is the one deciding (a head-to-head match),
 * and the panel says so instead.
 */
export default function MulliganOfferPanel({
  draft,
  opponent = "CPU",
  onDecide,
  disabled = false,
}: {
  draft: DraftState;
  opponent?: string;
  onDecide?: (take: boolean) => void;
  /** While a choice is being sent. */
  disabled?: boolean;
}) {
  const offer = draft.mulligan?.offer;
  if (!offer) return null;
  const mine = draft.pendingSide === "user" && onDecide;
  if (!mine) {
    return (
      <p className="w-full rounded-xl border border-sky-400/30 bg-sky-400/5 px-4 py-3 text-center text-sm text-sky-100">
        <Icon name="replay" /> {opponent} is deciding whether to mulligan {offer.player.name}…
      </p>
    );
  }
  return (
    <div className="flex w-full animate-pop flex-col items-center gap-3 rounded-xl border border-sky-400/40 bg-sky-400/10 px-4 py-4 text-center">
      <p className="text-sm font-semibold text-sky-100">
        <Icon name="replay" /> {opponent} won {offer.player.name} for{" "}
        <span className="font-money font-bold text-white">${offer.paid}</span>. Call your mulligan?
      </p>
      <p className="text-xs text-neutral-400">
        The sale&rsquo;s off, {opponent} gets the ${offer.paid} back, and he goes straight back up with both first bids
        showing. You get {MULLIGAN_COUNT} a draft.
      </p>
      <div className="flex w-full flex-wrap justify-center gap-2">
        <button type="button" className={btnPrimary} disabled={disabled} onClick={() => onDecide(true)}>
          Mulligan
        </button>
        <button type="button" className={btnOutline} disabled={disabled} onClick={() => onDecide(false)}>
          Let him go
        </button>
      </div>
    </div>
  );
}
