import Eyebrow from "@/components/kit/Eyebrow";
import type { ReactNode } from "react";

/** One stat column: a small header over its value. */
function Stat({ label, value, className }: { label: string; value: string; className: string }) {
  return (
    <div className="flex flex-col">
      <Eyebrow as="span" size="xs" className="text-neutral-500">
        {label}
      </Eyebrow>
      <span className={`font-num text-xs font-bold ${className}`}>{value}</span>
    </div>
  );
}

const signed = (n: number) => `${n >= 0 ? "+" : "−"}${Math.abs(n).toFixed(1)}`;

/**
 * The bottom of a Franchise board card, the same height on every card: one
 * short line (a coach's boost, or who a player would replace; empty
 * otherwise), then what claiming him does to your power in three columns:
 * what it adds to your lineup, facilities lost, and the net. `plan` null: nothing to show
 * (signed out, wouldn't help, can't afford), shown as dashes.
 */
export default function LotStats({
  line,
  plan,
}: {
  line?: ReactNode;
  plan: { talent: number; facilities: number } | null;
}) {
  const net = plan ? plan.talent - plan.facilities : 0;
  return (
    <div className="flex flex-col gap-1.5">
      <p className="h-4 truncate text-2xs leading-4 text-neutral-300">{line}</p>
      <div className="flex justify-between gap-1.5">
        <Stat label="Lineup" value={plan ? signed(plan.talent) : "–"} className="text-emerald-400" />
        <Stat
          label="Facilities"
          value={plan ? (plan.facilities > 0 ? `−${plan.facilities}` : "0") : "–"}
          className={plan && plan.facilities > 0 ? "text-brand-400" : "text-neutral-500"}
        />
        <Stat
          label="Net"
          value={plan ? signed(net) : "–"}
          className={!plan ? "text-neutral-500" : net >= 0 ? "text-emerald-300" : "text-red-400"}
        />
      </div>
    </div>
  );
}
