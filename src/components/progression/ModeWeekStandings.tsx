import type { ReactNode } from "react";
import Coins from "@/components/ui/Coins";
import { resultFromSide } from "@/domain/progression/rankShare";
import StandingsBoard, { type BoardColumn } from "./StandingsBoard";
import StandingsRow from "./StandingsRow";
import type { ModeWeekRow } from "@/hooks/useModeOfTheWeek";

const COLUMNS: BoardColumn[] = [{ label: "Best" }, { label: "Team" }];

/**
 * A Daily Mode day's board: each player's best try that day, the top `limit`
 * plus the viewer's own row if it's lower, with what each paid place wins.
 * Rows are the same height as the Daily Draft's and the Weekly Challenge's, so
 * boards side by side line up.
 */
export default function ModeWeekStandings({
  rows,
  meId,
  prizes,
  limit = 5,
  emptyNote,
  you,
}: {
  /** The day's board, or null while it loads. */
  rows: ModeWeekRow[] | null;
  meId: string | null;
  /** What 1st, 2nd… are paid (none for a day that wasn't paid on its own). */
  prizes: readonly number[];
  limit?: number;
  /** Said on an empty board. */
  emptyNote: string;
  /** The viewer's own row when they have no game yet: the board's last row, after a gap. */
  you?: ReactNode;
}) {
  const myIndex = meId && rows ? rows.findIndex((r) => r.user_id === meId) : -1;
  return (
    <StandingsBoard
      columns={COLUMNS}
      rows={rows ? rows.length : null}
      myIndex={myIndex}
      limit={limit}
      emptyNote={emptyNote}
      you={you}
      renderRow={(i) => {
        const row = rows![i];
        return (
          <StandingsRow
            key={row.user_id}
            rank={i + 1}
            userId={row.user_id}
            name={row.display_name}
            avatar={row.avatar_url}
            nickname={row.gm_title}
            isMe={row.user_id === meId}
          >
            <span
              className={`w-14 shrink-0 text-right font-num text-xs font-bold ${
                row.user_won ? "text-emerald-400" : "text-red-400"
              }`}
            >
              {resultFromSide(row.series_result, row.user_won)}
            </span>
            <span className="flex w-14 shrink-0 flex-col items-end leading-tight" title="Final power">
              <span className="font-power text-sm font-bold text-brand-400">{row.team_rating.toFixed(1)}</span>
              {prizes[i] !== undefined && <Coins amount={prizes[i]} className="text-3xs" />}
            </span>
          </StandingsRow>
        );
      }}
    />
  );
}
