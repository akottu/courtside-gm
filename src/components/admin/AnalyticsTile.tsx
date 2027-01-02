import Eyebrow from "@/components/kit/Eyebrow";
import { card } from "@/components/ui";

/** One number on the analytics page, with a line under it. */
export default function AnalyticsTile({ label, value, sub }: { label: string; value: number | string; sub: string }) {
  return (
    <div className={`${card} px-3.5 py-3`}>
      <Eyebrow size="sm" className="text-ink-faint">
        {label}
      </Eyebrow>
      <p className="font-bignum text-2xl font-bold text-ink">{value}</p>
      <p className="text-2xs text-ink-muted">{sub}</p>
    </div>
  );
}
