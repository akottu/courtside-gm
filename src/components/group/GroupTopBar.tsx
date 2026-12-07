import Link from "next/link";
import { PoolLabel } from "@/components/ui/TeamBadge";
import { IconText } from "@/components/ui/Icon";

/** One side of the bar: whose money, how much, and a note under it. */
export interface TopBarSide {
  label: string;
  amount: number;
  note: string;
}

/**
 * The bar across the top of a group draft, as in every draft: your money on
 * the left, the game in the middle, the money you're up against on the right.
 */
export default function GroupTopBar({
  left,
  right,
  title,
  category,
}: {
  left: TopBarSide;
  right: TopBarSide;
  title: string;
  category: string;
}) {
  return (
    <div className="sticky top-0 z-sticky border-b border-neutral-800 bg-background/90 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-xs text-neutral-500">{left.label}</span>
          <span className="font-mono text-lg font-bold text-brand-400">${left.amount}</span>
          <span className="truncate text-2xs text-neutral-500">{left.note}</span>
        </div>
        <div className="min-w-0 text-center">
          <Link href="/" className="text-sm font-bold tracking-wide text-white transition hover:text-brand-400">
            Courtside GM
          </Link>
          <p className="truncate text-2xs text-neutral-500">
            <IconText text={title} /> · <PoolLabel id={category} />
          </p>
        </div>
        <div className="flex min-w-0 flex-col items-end">
          <span className="truncate text-xs text-neutral-500">{right.label}</span>
          <span className="font-mono text-lg font-bold text-neutral-200">${right.amount}</span>
          <span className="truncate text-2xs text-neutral-500">{right.note}</span>
        </div>
      </div>
    </div>
  );
}
