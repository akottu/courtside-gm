import Eyebrow from "@/components/kit/Eyebrow";
import { IconText } from "@/components/ui/Icon";
import Link from "next/link";

interface HeaderProps {
  userBudget: number;
  cpuBudget: number;
  /** A string (its emoji drawn as icons) or your own markup. */
  categoryName?: React.ReactNode;
  /** Who the other side is; "CPU" unless this is a head-to-head match. */
  opponent?: string;
  /** "Player 7 of 10", in place of the site name. */
  progress?: string;
  /** Shown in place of each side's money, in a mode without any (Snake Draft: picks made). */
  userFigure?: string;
  cpuFigure?: string;
}

/**
 * The draft's sticky header: the progress and the pool in the middle, and each side's money on its side, small, so
 * it stays on screen while you bid. Spots and power are on the roster tabs (rosterTabStats), under each name.
 */
export default function Header({
  userBudget,
  cpuBudget,
  categoryName,
  opponent = "CPU",
  progress,
  userFigure,
  cpuFigure,
}: HeaderProps) {
  return (
    <div className="sticky top-0 z-sticky border-b border-neutral-900 bg-surface-sunken/95 backdrop-blur">
      <div className="mx-auto grid max-w-[1180px] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5 sm:px-6 sm:py-3">
        <div className="min-w-0">
          <Eyebrow size="sm" className="text-neutral-400">
            You
          </Eyebrow>
          <p className="font-money text-lg font-bold leading-tight text-brand-400 sm:text-xl">
            {userFigure ?? `$${userBudget}`}
          </p>
        </div>

        <div className="min-w-0 text-center">
          {progress ? (
            <p className="text-[13px] font-extrabold text-white sm:text-[15px]">{progress}</p>
          ) : (
            <Link href="/" className="text-sm font-bold text-white transition hover:text-brand-400">
              Courtside GM
            </Link>
          )}
          {categoryName && (
            <p className="mt-0.5 line-clamp-2 text-xs text-neutral-400 sm:truncate sm:text-[13px]">
              {typeof categoryName === "string" ? <IconText text={categoryName} /> : categoryName}
            </p>
          )}
        </div>

        <div className="min-w-0 text-right">
          <Eyebrow size="sm" className="truncate text-neutral-400">
            {opponent}
          </Eyebrow>
          <p className="font-money text-lg font-bold leading-tight text-neutral-100 sm:text-xl">
            {cpuFigure ?? `$${cpuBudget}`}
          </p>
        </div>
      </div>
    </div>
  );
}
