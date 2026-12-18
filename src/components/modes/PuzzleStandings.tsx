"use client";

import Link from "next/link";
import { useState } from "react";
import ModeStandings from "@/components/play/ModeStandings";
import Avatar from "@/components/ui/Avatar";
import RowHeader from "@/components/ui/RowHeader";
import { useAuth } from "@/hooks/AuthContext";
import { usePuzzleDayBoard } from "@/hooks/usePuzzleDayBoard";
import { DAY_BOARD_RULE, type DayBoardFormat, type DayBoardRow } from "@/domain/modes/puzzleBoards";

/** How many of today's tries the board lists before your own row. */
const TOP = 10;

/**
 * After a puzzle: today's board (everyone's try at today's puzzle, ranked by
 * the puzzle's result, then how fast) and the all-time standings (puzzle
 * rating), on two tabs. `refresh` reloads today's board (after a try is saved).
 */
export default function PuzzleStandings({
  format,
  day,
  refresh,
}: {
  format: DayBoardFormat;
  day: string;
  refresh?: unknown;
}) {
  const [tab, setTab] = useState<"today" | "all-time">("today");
  const tabCls = (on: boolean) =>
    `min-h-9 rounded-full border px-3.5 text-xs font-bold transition ${
      on ? "border-violet-400 bg-violet-400/10 text-violet-200" : "border-neutral-800 text-neutral-400 hover:text-white"
    }`;
  return (
    <section
      aria-labelledby={`${format}-standings-h`}
      className="flex flex-col gap-3 rounded-2xl border border-neutral-800 bg-surface p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={`${format}-standings-h`} className="text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">
          Standings
        </h2>
        <div className="flex gap-1.5" role="tablist" aria-label="Standings">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "today"}
            onClick={() => setTab("today")}
            className={tabCls(tab === "today")}
          >
            Today
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "all-time"}
            onClick={() => setTab("all-time")}
            className={tabCls(tab === "all-time")}
          >
            All-time
          </button>
        </div>
      </div>
      {tab === "today" ? <TodayBoard format={format} day={day} refresh={refresh} /> : <ModeStandings modeId={format} />}
    </section>
  );
}

function TodayBoard({ format, day, refresh }: { format: DayBoardFormat; day: string; refresh?: unknown }) {
  const { user } = useAuth();
  const { rows, error } = usePuzzleDayBoard(format, day, { refresh });
  const meId = user?.id ?? null;
  const mine = rows?.findIndex((r) => r.userId === meId) ?? -1;
  return (
    <div className="flex flex-col gap-1">
      <p className="text-3xs font-bold uppercase tracking-widest text-neutral-500">
        Today&apos;s puzzle · {DAY_BOARD_RULE[format]}
      </p>
      {rows === null ? (
        <div className="flex flex-col gap-1.5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-9 animate-pulse rounded-lg bg-neutral-900/70" />
          ))}
        </div>
      ) : error ? (
        <p className="py-3 text-center text-xs text-red-400">Couldn&apos;t load today&apos;s board: {error}</p>
      ) : rows.length === 0 ? (
        <p className="py-3 text-center text-xs text-neutral-500">No one yet today. Be the first on the board.</p>
      ) : (
        <ol className="flex flex-col gap-1">
          <li className="flex items-center gap-2.5 px-3 text-4xs font-bold uppercase tracking-wider text-neutral-600">
            <span className="w-5 shrink-0" />
            <span className="flex-1">GM</span>
            <span className="w-24 shrink-0 text-right">{format === "higher-lower" ? "Streak" : "Result"}</span>
            <span className="w-14 shrink-0 text-right">Time</span>
          </li>
          {rows.slice(0, TOP).map((r) => (
            <DayRow key={r.userId} row={r} me={r.userId === meId} />
          ))}
          {mine >= TOP && (
            <>
              <li className="text-center text-xs text-neutral-700" aria-hidden>
                &middot; &middot; &middot;
              </li>
              <DayRow row={rows[mine]} me />
            </>
          )}
        </ol>
      )}
    </div>
  );
}

function DayRow({ row, me }: { row: DayBoardRow; me: boolean }) {
  return (
    <li>
      <Link
        href={`/profile/${row.userId}`}
        className={`relative flex items-center gap-2.5 overflow-hidden rounded-lg border px-3 py-1.5 transition hover:border-violet-400/50 ${
          me ? "border-violet-400/50 bg-violet-400/5" : "border-neutral-800/60 bg-neutral-900/30"
        }`}
      >
        <RowHeader style={row.avatarUrl} full={me} />
        <span className="relative w-5 shrink-0 text-center font-mono text-3xs font-bold text-neutral-500">
          {row.place ?? "–"}
        </span>
        <Avatar name={row.name} url={row.avatarUrl} size={22} className="relative" />
        <span className="relative min-w-0 flex-1 truncate text-xs font-semibold text-white">
          {row.name}
          {me && <span className="ml-1 text-4xs font-bold uppercase text-violet-300">you</span>}
        </span>
        <span
          className={`relative w-24 shrink-0 truncate text-right font-mono text-xs font-bold ${
            row.place === null ? "text-red-400" : "text-violet-300"
          }`}
        >
          {row.result}
        </span>
        <span className="relative w-14 shrink-0 text-right font-mono text-xs text-neutral-400">{row.time ?? "–"}</span>
      </Link>
    </li>
  );
}
