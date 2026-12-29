import Icon from "@/components/ui/Icon";
import type { DraftState } from "@/domain/draft/draft";
import { LUX_SOFT_CAP, luxuryTax, nextDollarTax, spentOn } from "@/domain/modes/luxuryTax";

/**
 * Luxury Tax's meter: what you've spent against the soft and hard caps, the
 * tax it costs your power so far, and what the next dollar would add.
 * `opponent` names the other side, whose tax is shown too.
 */
export default function LuxuryTaxMeter({ draft, opponent = "CPU" }: { draft: DraftState; opponent?: string }) {
  const spent = spentOn(draft.userRoster);
  const theirs = spentOn(draft.cpuRoster);
  const over = Math.max(0, spent - LUX_SOFT_CAP);
  const tax = luxuryTax(spent);
  return (
    <div className="rounded-xl border border-amber-400/20 bg-amber-400/5 px-4 py-2.5 text-xs text-amber-100">
      <p className="flex flex-wrap justify-center gap-x-3 gap-y-0.5 font-num">
        <span>
          <Icon name="diamond" /> Spent <span className="font-money font-bold text-white">${spent}</span>
        </span>
        <span className={over > 0 ? "text-red-300" : "text-neutral-400"}>
          {over > 0 ? `Over by $${over} · −${tax.toFixed(1)}` : `$${LUX_SOFT_CAP - spent} before the tax`}
        </span>
        <span className="text-neutral-400">
          {over > 0 ? "next $1" : "first $1 over"}: −{nextDollarTax(Math.max(spent, LUX_SOFT_CAP)).toFixed(1)}
        </span>
        <span className="text-neutral-500">
          {opponent} ${theirs}
          {luxuryTax(theirs) > 0 ? ` · −${luxuryTax(theirs).toFixed(1)}` : ""}
        </span>
      </p>
    </div>
  );
}
