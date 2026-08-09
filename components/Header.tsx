interface HeaderProps {
  userBudget: number;
  cpuBudget: number;
  userSlotsOpen: number;
  cpuSlotsOpen: number;
  categoryName?: string;
}

export default function Header({ userBudget, cpuBudget, userSlotsOpen, cpuSlotsOpen, categoryName }: HeaderProps) {
  return (
    <div className="sticky top-0 z-10 border-b border-neutral-800 bg-[#0a0a0a]/90 backdrop-blur">
      <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
        <div className="flex flex-col">
          <span className="text-xs text-neutral-500">You</span>
          <span className="font-mono text-lg font-bold text-amber-400">${userBudget}</span>
          <span className="text-[11px] text-neutral-500">{userSlotsOpen} slots left</span>
        </div>

        <div className="text-center">
          <p className="text-sm font-bold tracking-wide text-white">Courtside GM</p>
          {categoryName && <p className="text-[11px] text-neutral-500">{categoryName}</p>}
        </div>

        <div className="flex flex-col items-end">
          <span className="text-xs text-neutral-500">CPU</span>
          <span className="font-mono text-lg font-bold text-amber-400">${cpuBudget}</span>
          <span className="text-[11px] text-neutral-500">{cpuSlotsOpen} slots left</span>
        </div>
      </div>
    </div>
  );
}
