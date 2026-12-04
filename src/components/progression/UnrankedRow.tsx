import Avatar from "@/components/ui/Avatar";

/**
 * The player's own row under a home board they aren't on yet: a dash for the
 * place and what gets them on. The same height as the boards' rows.
 */
export default function UnrankedRow({
  name,
  avatar,
  note,
  below,
}: {
  name: string;
  avatar: string | null;
  note: string;
  /** Under a board (with the dots between), or on its own. */
  below: boolean;
}) {
  return (
    <>
      {below && <li className="text-center text-xs text-neutral-700">&middot; &middot; &middot;</li>}
      <li className="flex h-[54px] items-center gap-3 rounded-xl border border-brand-500/40 bg-brand-500/5 px-3">
        <span className="w-5 shrink-0 text-center font-mono text-xs font-bold text-neutral-500">–</span>
        <Avatar name={name} url={avatar} size={26} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="truncate text-sm font-semibold text-white">{name}</span>
            <span className="text-3xs font-bold uppercase text-brand-400">you</span>
          </span>
          <span className="truncate text-3xs font-bold uppercase tracking-wide text-neutral-500">{note}</span>
        </span>
      </li>
    </>
  );
}
