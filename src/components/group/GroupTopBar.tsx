import Link from "next/link";
import { PoolLabel } from "@/components/ui/TeamBadge";
import { IconText } from "@/components/ui/Icon";

/** One side of the bar: whose money, how much, and a note under it (a list: one line each, e.g. each GM's money). */
export interface TopBarSide {
  label: string;
  amount: number;
  note: string | string[];
}

/** The note's lines, each cut to the side's width. */
function Note({ note }: { note: string | string[] }) {
  return (
    <>
      {(Array.isArray(note) ? note : [note]).map((line, i) => (
        <span key={i} className="max-w-full truncate text-2xs leading-snug text-neutral-500">
          {line}
        </span>
      ))}
    </>
  );
}

/**
 * The bar across the top of a group draft, as in every draft: your money on
 * the left, the game in the middle, the money you're up against on the right.
 * The sides share the room evenly and cut their text to it, so a long note
 * never runs into the middle.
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
      <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
        <div className="flex min-w-0 flex-1 basis-0 flex-col items-start">
          <span className="max-w-full truncate text-xs text-neutral-500">{left.label}</span>
          <span className="font-money text-lg font-bold text-brand-400">${left.amount}</span>
          <Note note={left.note} />
        </div>
        <div className="min-w-0 max-w-[40%] shrink text-center">
          <Link
            href="/"
            className="whitespace-nowrap text-sm font-bold tracking-wide text-white transition hover:text-brand-400"
          >
            Courtside GM
          </Link>
          <p className="truncate text-2xs text-neutral-500">
            <IconText text={title} /> · <PoolLabel id={category} />
          </p>
        </div>
        <div className="flex min-w-0 flex-1 basis-0 flex-col items-end text-right">
          <span className="max-w-full truncate text-xs text-neutral-500">{right.label}</span>
          <span className="font-money text-lg font-bold text-neutral-200">${right.amount}</span>
          <Note note={right.note} />
        </div>
      </div>
    </div>
  );
}
