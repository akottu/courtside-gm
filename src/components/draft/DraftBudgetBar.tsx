import { IconText } from "@/components/ui/Icon";
import Link from "next/link";

interface HeaderProps {
  userBudget: number;
  cpuBudget: number;
  userSlotsOpen: number;
  cpuSlotsOpen: number;
  /** A string (its emoji drawn as icons) or your own markup. */
  categoryName?: React.ReactNode;
  /** Who the other side is; "CPU" unless this is a head-to-head match. */
  opponent?: string;
  /** "Player 7 of 10", in place of the site name. */
  progress?: string;
}

export default function Header({
  userBudget,
  cpuBudget,
  userSlotsOpen,
  cpuSlotsOpen,
  categoryName,
  opponent = "CPU",
  progress,
}: HeaderProps) {
  return (
    <div className="sticky top-0 z-10 border-b border-neutral-900 bg-[#0d0d0d]/95 backdrop-blur">
      <div className="mx-auto grid max-w-[1180px] grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 py-2.5 sm:px-6 sm:py-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-neutral-400">You</p>
          <p className="font-mono text-[22px] font-bold leading-tight text-amber-400 sm:text-[28px]">${userBudget}</p>
          <p className="text-xs text-neutral-400">
            {userSlotsOpen} slot{userSlotsOpen === 1 ? "" : "s"} open
          </p>
        </div>

        <div className="min-w-0 text-center">
          {progress ? (
            <p className="text-[13px] font-extrabold text-white sm:text-[15px]">{progress}</p>
          ) : (
            <Link href="/" className="text-sm font-bold text-white transition hover:text-amber-400">
              Courtside GM
            </Link>
          )}
          {categoryName && (
            <p className="mt-0.5 truncate text-xs text-neutral-400 sm:text-[13px]">
              {typeof categoryName === "string" ? <IconText text={categoryName} /> : categoryName}
            </p>
          )}
        </div>

        <div className="min-w-0 text-right">
          <p className="truncate text-[11px] font-bold uppercase tracking-[0.14em] text-neutral-400">{opponent}</p>
          <p className="font-mono text-[22px] font-bold leading-tight text-neutral-100 sm:text-[28px]">${cpuBudget}</p>
          <p className="text-xs text-neutral-400">
            {cpuSlotsOpen} slot{cpuSlotsOpen === 1 ? "" : "s"} open
          </p>
        </div>
      </div>
    </div>
  );
}
