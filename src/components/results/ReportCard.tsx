import { Fragment, type ReactNode } from "react";
import Eyebrow from "@/components/kit/Eyebrow";
import Icon, { type IconName } from "@/components/ui/Icon";
import type { ReportCard as Card, ReportLine } from "@/domain/recap/reportCard";

const ICONS: Record<ReportLine["kind"], { name: IconName; className: string }> = {
  "best-buy": { name: "sell", className: "text-emerald-400" },
  overpaid: { name: "trending_up", className: "text-red-400" },
  "money-left": { name: "savings", className: "text-ink-muted" },
};

/** A line's text with its dollar amounts in the money style, and the rating that ends a best buy in the rating style. */
function styled(text: string, kind: ReportLine["kind"]): ReactNode {
  return text.split(/(\$\d+|(?<=, a )\d+$)/).map((part, i) =>
    /^\$\d+$/.test(part) ? (
      <span key={i} className="font-money font-bold text-brand-400">
        {part}
      </span>
    ) : kind === "best-buy" && /^\d+$/.test(part) ? (
      <span key={i} className="font-rating text-ink">
        {part}
      </span>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  );
}

/**
 * The draft's report card under the result: "Your draft", the GM label it earned and why, then the best buy, the
 * biggest overpay and the money left (src/domain/recap/reportCard.ts), with a way to share it.
 */
export default function ReportCard({ card, share }: { card: Card; share?: ReactNode }) {
  return (
    <section aria-labelledby="report-card-h" className="rounded-2xl border border-line bg-surface p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Eyebrow className="text-ink-faint">Your draft</Eyebrow>
          <h2 id="report-card-h" className="mt-1 font-nickname text-3xl leading-tight text-brand-400">
            {card.label.name}
          </h2>
        </div>
        {share}
      </div>
      <p className="mt-2 text-sm text-ink-body">{styled(card.line, "overpaid")}</p>
      <ul className="mt-4 flex flex-col gap-2">
        {card.lines.map((l) => (
          <li
            key={l.kind}
            className="flex items-center gap-3 rounded-xl border border-line bg-panel/50 px-3 py-2.5 text-sm text-ink-body"
          >
            <Icon name={ICONS[l.kind].name} className={`shrink-0 text-lg ${ICONS[l.kind].className}`} />
            <span className="min-w-0">
              {l.kind === "money-left" ? (
                <>
                  {styled(l.lead, l.kind)} {l.detail}
                </>
              ) : (
                <>
                  {l.lead}
                  {l.player ? ": " : " "}
                  {l.player && <strong className="font-player text-ink">{l.player}</strong>}
                  {l.player ? (l.kind === "overpaid" ? ", " : " ") : ""}
                  {styled(l.detail, l.kind)}
                </>
              )}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
