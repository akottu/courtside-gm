"use client";

import type { ReactNode } from "react";
import Coins from "@/components/ui/Coins";
import { CHALLENGE_PRIZES as CHALLENGE_REWARDS } from "@/domain/progression/coins";
import type { ChallengeStandingRow } from "@/data/gameRecords";
import { resultFromSide } from "@/domain/progression/rankShare";
import StandingsBoard, { type BoardColumn } from "./StandingsBoard";
import StandingsRow from "./StandingsRow";

interface ChallengeStandingsProps {
  /** The week's board, or null while it loads. */
  rows: ChallengeStandingRow[] | null;
  meId: string | null;
  /** Rows tall: the top this many, or the top ones less two, a gap and the viewer's own row if it falls below. */
  limit?: number;
  /** Said on an empty board. */
  emptyNote: string;
  /** The viewer's own row when they have no try yet: the board's last row, after a gap. */
  you?: ReactNode;
}

const COLUMNS: BoardColumn[] = [
  { label: "Best try", title: "The try their best result came on", wideOnly: true, center: true },
  { label: "Result" },
  { label: "Team" },
];

export default function ChallengeStandings({ rows, meId, limit = 10, emptyNote, you }: ChallengeStandingsProps) {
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
        const rank = i + 1;
        return (
          <StandingsRow
            key={row.user_id}
            rank={rank}
            userId={row.user_id}
            name={row.display_name}
            avatar={row.avatar_url}
            nickname={row.gm_title}
            isMe={row.user_id === meId}
          >
            <span className="hidden w-14 shrink-0 text-center font-num text-xs text-neutral-400 sm:inline">
              {row.tries_to_best}
            </span>
            <span
              className={`w-14 shrink-0 text-right font-num text-xs font-bold ${
                row.user_won ? "text-emerald-400" : "text-red-400"
              }`}
            >
              {resultFromSide(row.series_result, row.user_won)}
            </span>
            <span
              className="flex w-14 shrink-0 flex-col items-end leading-tight"
              title="Your power vs the CPU team you faced"
            >
              <span className="font-power text-sm font-bold text-brand-400">{Number(row.team_rating).toFixed(1)}</span>
              {rank <= CHALLENGE_REWARDS.length ? (
                <Coins amount={CHALLENGE_REWARDS[rank - 1]} className="text-3xs" />
              ) : row.cpu_rating != null ? (
                <span className="font-power text-3xs text-neutral-500">vs {Number(row.cpu_rating).toFixed(1)}</span>
              ) : null}
            </span>
          </StandingsRow>
        );
      }}
    />
  );
}
