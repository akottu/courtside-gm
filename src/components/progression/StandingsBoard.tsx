import { Fragment, type ReactNode } from "react";
import { boardSlots } from "@/domain/progression/boardSlots";

/** A column on the right of a board's rows: its header, a tooltip, and whether it hides on a phone. */
export interface BoardColumn {
  label: string;
  title?: string;
  wideOnly?: boolean;
  /** Centred over its values (a count) rather than right-aligned (a result or a power). */
  center?: boolean;
}

/** Every board row's height, so boards side by side line up row for row. */
export const BOARD_ROW = "h-[54px]";

/**
 * A home card's short standings: the header, then `limit` rows, always. The top places, or the top ones less two,
 * a gap and the viewer when they're further down or not on the board yet (`you`, their own row, in the last row);
 * a board shorter than that is topped up with open places, so an empty board is as tall as a full one and the card
 * beside it still lines up. `rows === null` is still loading.
 * Each board draws its own rows (`renderRow`, usually a StandingsRow); this owns everything around them.
 */
export default function StandingsBoard({
  columns,
  rows,
  myIndex,
  limit,
  renderRow,
  emptyNote,
  you,
}: {
  columns: BoardColumn[];
  /** How many places the board has, or null while it loads. */
  rows: number | null;
  /** The viewer's place (index), or -1. */
  myIndex: number;
  limit: number;
  renderRow: (index: number) => ReactNode;
  /** Said in the first open row of an empty board ("Be the first on the board."). */
  emptyNote: string;
  /** The viewer's own row when they have no place yet (an UnrankedRow): it takes the last row, after a gap. */
  you?: ReactNode;
}) {
  const slots = rows === null ? [] : boardSlots(rows, myIndex, limit, true, you !== undefined);
  return (
    <ol className="flex min-w-0 flex-col gap-1.5" aria-busy={rows === null || undefined}>
      <li
        aria-hidden
        className="flex items-center gap-3 px-3 text-3xs font-bold uppercase tracking-wider text-neutral-600"
      >
        <span className="w-5 shrink-0 text-center">#</span>
        <span className="flex-1 pl-[38px]">GM</span>
        {columns.map((c) => (
          <span
            key={c.label}
            title={c.title}
            className={`w-14 shrink-0 whitespace-nowrap ${c.center ? "text-center" : "text-right"} ${c.wideOnly ? "hidden sm:inline" : ""}`}
          >
            {c.label}
          </span>
        ))}
      </li>
      {rows === null
        ? Array.from({ length: limit }, (_, i) => (
            <li key={i} aria-hidden className={`${BOARD_ROW} animate-pulse rounded-xl bg-neutral-900/70`} />
          ))
        : slots.map((s, i) =>
            s === "gap" ? (
              <li
                key="gap"
                aria-hidden
                className={`flex ${BOARD_ROW} items-center justify-center text-base tracking-[0.4em] text-neutral-600`}
              >
                &middot;&middot;&middot;
              </li>
            ) : s === "you" ? (
              <Fragment key="you">{you}</Fragment>
            ) : s === "open" ? (
              <OpenRow key={`open-${i}`} rank={i + 1} note={rows === 0 && i === 0 ? emptyNote : undefined} />
            ) : (
              renderRow(s)
            ),
          )}
    </ol>
  );
}

/** A place nobody has taken yet: its number, dimmed, and on an empty board's first row what to do about it. */
function OpenRow({ rank, note }: { rank: number; note?: string }) {
  return (
    <li
      className={`flex ${BOARD_ROW} items-center gap-3 rounded-xl border border-dashed border-neutral-800 px-3`}
      aria-label={note ?? `Place ${rank} open`}
    >
      <span className="w-5 shrink-0 text-center font-num text-xs font-bold text-neutral-700">{rank}</span>
      {note && <span className="text-sm text-neutral-500">{note}</span>}
    </li>
  );
}
