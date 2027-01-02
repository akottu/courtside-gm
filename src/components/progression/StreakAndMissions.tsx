"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import Icon, { EmojiIcon } from "@/components/ui/Icon";
import { card } from "@/components/ui";
import Coins from "@/components/ui/Coins";
import { useState } from "react";
import { useAuth } from "@/hooks/AuthContext";
import { useStreak } from "@/hooks/useStreak";
import { useMissions } from "@/hooks/useMissions";
import { useMissionContext } from "@/hooks/useMissionContext";
import { missionGoal, missionRoute, type MissionContext } from "@/domain/progression/missionGoals";
import MissionSheet from "./MissionSheet";
import {
  currentDay,
  missionProgressLabel,
  type MissionPeriodReport,
  type MissionStatus,
} from "@/domain/progression/missions";

type Period = "daily" | "weekly" | "monthly";

const PERIODS: Period[] = ["daily", "weekly", "monthly"];

const LABEL: Record<Period, string> = { daily: "Daily", weekly: "Weekly", monthly: "Monthly" };

/** Each period's accent: done rows, the count and the check. */
const ACCENT: Record<Period, { text: string; bg: string; bar: string }> = {
  daily: { text: "text-emerald-400", bg: "bg-emerald-500/10", bar: "bg-emerald-400" },
  weekly: { text: "text-sky-400", bg: "bg-sky-500/10", bar: "bg-sky-400" },
  monthly: { text: "text-orange-400", bg: "bg-orange-500/10", bar: "bg-orange-400" },
};

/** "Dec 1": when this month's missions roll over. */
function nextMonthLabel(): string {
  const eastern = new Date(new Date().toLocaleString("en-US", { timeZone: "America/New_York" }));
  const next = new Date(eastern.getFullYear(), eastern.getMonth() + 1, 1);
  return next.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/**
 * Your streak and every mission at once: daily, weekly and monthly side by
 * side on a wide screen, one tab at a time on a phone.
 */
export default function StreakAndMissions() {
  const { user } = useAuth();
  const { streak, bestStreak, lastDate } = useStreak();
  const { report, failed } = useMissions();
  const [tab, setTab] = useState<Period>("daily");
  // The mission opened (its sheet: what counts, how far along, where to play it).
  const [open, setOpen] = useState<{ mission: MissionStatus; each: number } | null>(null);
  const ctx = useMissionContext();
  const day = currentDay();

  if (!user) return null;

  const resets: Record<Period, string> = {
    daily: "resets midnight ET",
    weekly: "resets Monday",
    monthly: `resets ${nextMonthLabel()}`,
  };
  const playedToday = lastDate === day;

  return (
    <section aria-labelledby="missions-h" className={`${card} flex flex-col gap-4 p-4 sm:p-5`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Eyebrow as="h2" className="text-neutral-400" id="missions-h">
          Missions
        </Eyebrow>
        {streak > 0 ? (
          <span className="inline-flex items-center gap-2 rounded-full bg-brand-selected px-3 py-1.5 text-sm font-bold text-brand-400">
            <Icon name="local_fire_department" /> {streak}-day streak
            <span className="font-normal text-brand-500/70">
              {playedToday ? "· safe for today" : "· play today to keep it"}
              {bestStreak > streak && ` · best ${bestStreak}`}
            </span>
          </span>
        ) : bestStreak > 0 ? (
          <span className="text-sm text-neutral-400">No streak going. Play today to start one.</span>
        ) : null}
      </div>

      {/* Phone: one period at a time. */}
      <div className="flex gap-1 rounded-xl bg-neutral-900/70 p-1 md:hidden" role="tablist">
        {PERIODS.map((p) => {
          const done = report?.[p].missions.filter((m) => m.completed).length;
          return (
            <button
              key={p}
              role="tab"
              aria-selected={tab === p}
              onClick={() => setTab(p)}
              className={`min-h-10 flex-1 rounded-lg text-sm font-semibold transition ${
                tab === p ? "bg-neutral-800 text-white" : "text-neutral-400"
              }`}
            >
              {LABEL[p]}
              {done !== undefined && <span className={`ml-1.5 ${done === 3 ? ACCENT[p].text : ""}`}>{done}/3</span>}
            </button>
          );
        })}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {PERIODS.map((p) => (
          <div key={p} className={`min-w-0 flex-col gap-2 ${tab === p ? "flex" : "hidden"} md:flex`}>
            <MissionColumn
              period={p}
              report={report?.[p] ?? null}
              failed={failed}
              resets={resets[p]}
              ctx={ctx}
              onOpen={(mission) => setOpen({ mission, each: report?.[p].each ?? 0 })}
            />
          </div>
        ))}
      </div>
      {open && ctx && <MissionSheet mission={open.mission} each={open.each} ctx={ctx} onClose={() => setOpen(null)} />}
    </section>
  );
}

function MissionColumn({
  period,
  report,
  failed,
  resets,
  ctx,
  onOpen,
}: {
  period: Period;
  report: MissionPeriodReport | null;
  failed: boolean;
  resets: string;
  /** What the player has open (null while loading). */
  ctx: MissionContext | null;
  onOpen: (m: MissionStatus) => void;
}) {
  const accent = ACCENT[period];
  const done = report?.missions.filter((m) => m.completed).length ?? 0;
  return (
    <>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-[15px] font-extrabold text-white">
          {LABEL[period]}{" "}
          <span className={`font-num text-sm ${done === 3 ? accent.text : "text-neutral-400"}`}>{done}/3</span>
        </h3>
        <span className="text-xs text-neutral-500">{resets}</span>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-neutral-800" aria-hidden>
        <div className={`h-full ${accent.bar} transition-all`} style={{ width: `${(done / 3) * 100}%` }} />
      </div>
      <ul className="flex flex-col gap-1.5">
        {report === null ? (
          failed ? (
            <li className="rounded-xl bg-neutral-900/60 px-3 py-3 text-xs text-neutral-500">
              Couldn&rsquo;t load your missions. Refresh to try again.
            </li>
          ) : (
            [0, 1, 2].map((i) => <li key={i} className="h-24 animate-pulse rounded-xl bg-neutral-900/70" />)
          )
        ) : (
          report.missions.map((m) => (
            <MissionRow
              key={m.id}
              mission={m}
              period={period}
              each={report.each}
              locked={!m.completed && ctx !== null && missionRoute(missionGoal(m.id), ctx).href === null}
              onOpen={ctx ? () => onOpen(m) : undefined}
            />
          ))
        )}
      </ul>
      {report && (
        <p className="text-2xs text-neutral-500">
          All three: <Coins amount={report.bonus} plus className="text-xs" /> bonus
        </p>
      )}
    </>
  );
}

/** How far along, 0 to 1 (a rating mission counts from 70, about the lowest team anyone builds). */
function progressShare(m: MissionStatus): number {
  if (m.unit === "rating") return Math.max(0, Math.min(1, (m.have - 70) / (m.need - 70)));
  return Math.min(1, m.have / m.need);
}

function MissionRow({
  mission: m,
  period,
  each,
  locked,
  onOpen,
}: {
  mission: MissionStatus;
  period: Period;
  each: number;
  /** Out of reach: none of the pools or modes it needs are unlocked. */
  locked: boolean;
  /** Opens its sheet (once the player's unlocks have loaded). */
  onOpen?: () => void;
}) {
  const accent = ACCENT[period];
  return (
    // Every row the same height, in every column, whether it has a progress bar or a long description.
    <li>
      <button
        onClick={onOpen}
        disabled={!onOpen}
        aria-label={`${m.name}: ${m.description}`}
        className={`flex h-24 w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition ${
          m.completed ? accent.bg : "bg-neutral-900/60 hover:bg-neutral-800/70"
        }`}
      >
        <EmojiIcon emoji={m.emoji} className={`shrink-0 text-lg ${m.completed ? accent.text : "text-neutral-500"}`} />
        <span className="min-w-0 flex-1">
          <span className={`block text-sm font-semibold ${m.completed ? accent.text : "text-neutral-200"}`}>
            {m.name}
          </span>
          <span className="line-clamp-2 block text-xs leading-snug text-neutral-500">{m.description}</span>
          {!m.completed && (
            <span className="mt-1 flex items-center gap-2">
              <span
                className="h-1 flex-1 overflow-hidden rounded-full bg-neutral-800"
                role="progressbar"
                aria-label={`${m.name} progress`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(progressShare(m) * 100)}
              >
                <span className={`block h-full ${accent.bar}`} style={{ width: `${progressShare(m) * 100}%` }} />
              </span>
              <span className="shrink-0 font-num text-2xs text-neutral-400">{missionProgressLabel(m)}</span>
            </span>
          )}
        </span>
        {m.completed ? (
          <Icon name="check" className={`shrink-0 ${accent.text}`} />
        ) : locked ? (
          <span className="flex shrink-0 flex-col items-center text-neutral-500">
            <Icon name="lock" />
            <Eyebrow as="span" size="xs">
              Locked
            </Eyebrow>
          </span>
        ) : (
          <Coins amount={each} plus className="shrink-0 text-xs" />
        )}
      </button>
    </li>
  );
}
