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
  /** Each side's power with the players won so far (null: nobody yet). */
  userScore?: number | null;
  cpuScore?: number | null;
  /** Shown in place of each side's money, in a mode without any (Snake Draft: picks made). */
  userFigure?: string;
  cpuFigure?: string;
}

/** "Power 87.4" on one line, or a dash before the side has anyone. (Open slots are on the roster tabs.) */
function ScoreLine({ score }: { score: number | null | undefined }) {
  if (score === undefined) return null;
  return (
    <p className="whitespace-nowrap text-xs text-neutral-400">
      Power <span className="font-rating font-bold text-white">{score === null ? "–" : score.toFixed(1)}</span>
    </p>
  );
}

export default function Header({
  userBudget,
  cpuBudget,
  categoryName,
  opponent = "CPU",
  progress,
  userScore,
  cpuScore,
  userFigure,
  cpuFigure,
}: HeaderProps) {
  return (
    <div className="sticky top-0 z-sticky border-b border-neutral-900 bg-surface-sunken/95 backdrop-blur">
      <div className="mx-auto grid max-w-[1180px] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5 sm:px-6 sm:py-3">
        <div className="min-w-0">
          <p className="text-2xs font-bold uppercase tracking-[0.14em] text-neutral-400">You</p>
          <p className="font-money text-[22px] font-bold leading-tight text-brand-400 sm:text-[28px]">
            {userFigure ?? `$${userBudget}`}
          </p>
          <ScoreLine score={userScore} />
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
          <p className="truncate text-2xs font-bold uppercase tracking-[0.14em] text-neutral-400">{opponent}</p>
          <p className="font-money text-[22px] font-bold leading-tight text-neutral-100 sm:text-[28px]">
            {cpuFigure ?? `$${cpuBudget}`}
          </p>
          <ScoreLine score={cpuScore} />
        </div>
      </div>
    </div>
  );
}
