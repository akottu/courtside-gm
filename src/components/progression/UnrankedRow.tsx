import Eyebrow from "@/components/kit/Eyebrow";
import Avatar from "@/components/ui/Avatar";
import { BOARD_ROW } from "./StandingsBoard";

/**
 * The player's own row on a home board they aren't on yet, in its last row after the gap (StandingsBoard `you`): a
 * dash for the place and what gets them on. The same height as the boards' rows.
 */
export default function UnrankedRow({ name, avatar, note }: { name: string; avatar: string | null; note: string }) {
  return (
    <li
      className={`flex ${BOARD_ROW} items-center gap-3 rounded-xl border border-accent-line/40 bg-accent-fill/5 px-3`}
    >
      <span className="w-5 shrink-0 text-center font-num text-xs font-bold text-ink-faint">–</span>
      <Avatar name={name} url={avatar} size={26} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-semibold text-ink">{name}</span>
        <Eyebrow as="span" size="xs" className="truncate text-ink-faint">
          {note}
        </Eyebrow>
      </span>
    </li>
  );
}
