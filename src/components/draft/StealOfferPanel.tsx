import Icon from "@/components/ui/Icon";
import { btnOutline, btnPrimary } from "@/components/ui";
import type { DraftState } from "@/domain/draft/draft";
import { STEAL_COUNT } from "@/domain/modes/steal";

/**
 * Steal's choice: the other side just won a player, and you can take him off
 * them for nothing, the money they paid gone with him. `onDecide` is missing while the other side is the
 * one deciding (a head-to-head match), and the panel says so instead.
 */
export default function StealOfferPanel({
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
  const offer = draft.steal?.offer;
  if (!offer) return null;
  const mine = draft.pendingSide === "user" && onDecide;
  if (!mine) {
    return (
      <p className="w-full rounded-xl border border-amber-400/30 bg-amber-400/5 px-4 py-3 text-center text-sm text-amber-100">
        <Icon name="back_hand" /> {opponent} is deciding whether to steal {offer.player.name}…
      </p>
    );
  }
  const left = draft.steal?.left.user ?? 0;
  const paid = offer.paid ?? draft.reveal?.amountPaid ?? 0;
  const free = offer.price === 0;
  return (
    <div className="flex w-full animate-pop flex-col items-center gap-3 rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-4 text-center">
      <p className="text-sm font-semibold text-amber-100">
        <Icon name="back_hand" /> {opponent} won {offer.player.name}
        {free ? (
          <>
            {" "}
            for <span className="font-money font-bold text-white">${paid}</span>. Steal him?
          </>
        ) : (
          <>
            . Steal him for <span className="font-money font-bold text-white">${offer.price}</span>?
          </>
        )}
      </p>
      <p className="text-xs text-neutral-400">
        {free
          ? `He's yours for nothing, and ${opponent}'s $${paid} is gone.`
          : `${opponent} gets their $${paid} back; you pay $${offer.price}.`}{" "}
        {left} of {STEAL_COUNT} steals left.
      </p>
      <div className="flex w-full flex-wrap justify-center gap-2">
        <button type="button" className={btnPrimary} disabled={disabled} onClick={() => onDecide(true)}>
          {free ? "Steal him" : `Steal for $${offer.price}`}
        </button>
        <button type="button" className={btnOutline} disabled={disabled} onClick={() => onDecide(false)}>
          Let him go
        </button>
      </div>
    </div>
  );
}
