import Eyebrow from "@/components/kit/Eyebrow";
import { IconText } from "@/components/ui/Icon";

/**
 * The strip over a round-by-round group draft: three facts about how this
 * game is played, and how far through the pool the draft is.
 */
export default function RoundsHeader({
  tiles,
  drafted,
  total,
}: {
  tiles: { big: string; small: string }[];
  drafted: number;
  total: number;
}) {
  const pct = total > 0 ? Math.round((100 * drafted) / total) : 0;
  return (
    <div className="overflow-hidden rounded-2xl border border-brand-400/20 bg-brand-400/[0.03]">
      <div className="grid grid-cols-3 divide-x divide-brand-400/15">
        {tiles.map((t) => (
          <div key={t.small} className="px-2 py-2.5 text-center">
            <p className="font-num text-sm font-bold text-brand-200 sm:text-base">
              <IconText text={t.big} />
            </p>
            <p className="mt-0.5 text-3xs leading-tight text-neutral-500 sm:text-2xs">{t.small}</p>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-3 border-t border-brand-400/15 px-3 py-2.5 sm:px-4">
        <Eyebrow as="span" size="xs" className="shrink-0 text-neutral-500">
          Draft
        </Eyebrow>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-800">
          <div className="h-full rounded-full bg-brand-400 transition-all" style={{ width: `${pct}%` }} />
        </div>
        <span className="shrink-0 font-num text-2xs text-neutral-400">
          {total - drafted} of {total} left
        </span>
      </div>
    </div>
  );
}
