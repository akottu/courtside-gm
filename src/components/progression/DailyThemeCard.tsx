"use client";

import RankLine from "./RankLine";
import ShareRankButton from "./ShareRankButton";
import { rankShareText, siteLink } from "@/domain/progression/rankShare";
import { ThemeMark } from "@/components/ui/TeamBadge";
import RowHeader from "@/components/ui/RowHeader";
import GmLabel from "@/components/ui/GmLabel";
import { EVENT_ICONS } from "@/components/home/eventSymbols";
import EventInfo, { prizeLine } from "@/components/home/EventInfo";
import Icon from "@/components/ui/Icon";
import { btnDaily, btnOutline } from "@/components/ui";

import { Fragment, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Avatar from "@/components/ui/Avatar";
import { useAuth } from "@/hooks/AuthContext";
import { dailyTheme } from "@/domain/progression/dailyThemes";
import { dailyCpu, dailyRanksLosses } from "@/domain/progression/boardLevels";
import { DIFFICULTY_LABELS } from "@/domain/cpu/cpu";
import { poolSize } from "@/domain/players/pools";
import { supabase } from "@/data/supabase";
import { DAILY_PRIZES } from "@/domain/progression/coins";
import Coins from "@/components/ui/Coins";
import { readCached, useIsoLayoutEffect, writeCached } from "@/hooks/useCachedState";
import { loadDailyBoard, type DailyEntry } from "@/data/homeLoaders";
import { useHomeNow, useHomeSeed } from "@/components/home/HomeSeed";
import UnrankedRow from "./UnrankedRow";
import { useMounted } from "@/hooks/useMounted";
import { timeLeft } from "@/domain/progression/weeklyChallenge";

type LeaderboardEntry = DailyEntry;

const REWARDS = DAILY_PRIZES;
const PAID = REWARDS.length;

type Tab = "today" | "yesterday";

/** Midnight Eastern at the start of the day `now` falls in. */
function easternDayStart(now: Date): Date {
  const inEastern = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" }));
  const diffMs = now.getTime() - inEastern.getTime();
  inEastern.setHours(0, 0, 0, 0);
  return new Date(inEastern.getTime() + diffMs);
}

function formatResult(result: string, won: boolean): string {
  const [hi, lo] = result.split("-");
  return won ? `W ${hi}-${lo}` : `L ${lo}-${hi}`;
}

/**
 * The daily themed draft card on the home page with integrated leaderboard.
 * Mirrors the WeeklyChallenge card structure.
 */
export default function DailyThemeCard({
  expanded: expandedProp,
  onToggle,
}: {
  /** When the home page lines this card up with the weekly one, it owns the open state. */
  expanded?: boolean;
  onToggle?: () => void;
} = {}) {
  const router = useRouter();
  const { user, displayName, avatarUrl } = useAuth();
  // Today: midnight ET of the day the home page says it is (when it was built, until the browser takes over).
  const homeNow = useHomeNow();
  const dayStart = easternDayStart(homeNow).getTime();
  // The time to the reset, where the other challenge cards show theirs. It waits for the browser (the cached page
  // may be from an earlier hour) and ticks each minute, like the weekly card's.
  const [now, setNow] = useState(homeNow);
  const mounted = useMounted();
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);
  // Tomorrow's midnight ET: today's start plus a day and a bit, floored to its midnight (safe across DST).
  const resetsAt = easternDayStart(new Date(easternDayStart(now).getTime() + 26 * 3600_000));
  const { theme, dateLabel } = useMemo(() => dailyTheme(new Date(dayStart + 12 * 3600_000)), [dayStart]);
  // Yesterday's board: the theme of the day before today's midnight ET.
  const yesterday = useMemo(() => ({ theme: dailyTheme(new Date(dayStart - 12 * 3600_000)).theme }), [dayStart]);
  const [tab, setTab] = useState<Tab>("today");
  // From the new board rules, every game ranks (src/domain/progression/boardLevels).
  const newRules = dailyRanksLosses(dateLabel);
  const yesterdayLabel = useMemo(() => dailyTheme(new Date(dayStart - 12 * 3600_000)).dateLabel, [dayStart]);
  const boardNewRules = dailyRanksLosses(tab === "today" ? dateLabel : yesterdayLabel);
  // Every winner of each day's board, best first (today's loads on mount for "You're 3rd").
  // The home page arrives with today's board filled in (src/data/homeLoaders).
  const seed = useHomeSeed();
  const [boards, setBoards] = useState<Partial<Record<Tab, LeaderboardEntry[]>>>(() =>
    seed?.daily && seed.daily.themeId === theme.id ? { today: seed.daily.rows } : {},
  );
  // A new day (the page was built yesterday): yesterday's rows aren't today's.
  const [boardsFor, setBoardsFor] = useState(theme.id);
  if (boardsFor !== theme.id) {
    setBoardsFor(theme.id);
    setBoards({});
  }
  const ranked = boards[tab] ?? null;
  const entries = ranked ? ranked.slice(0, PAID) : null;
  const [ownExpanded, setOwnExpanded] = useState(false);
  const expanded = expandedProp ?? ownExpanded;
  const toggle = onToggle ?? (() => setOwnExpanded((v) => !v));
  // Closing the standings brings the card back to today.
  useEffect(() => {
    if (!expanded) setTab("today");
  }, [expanded]);

  // Last visit's boards show at once (for the same theme); fresh ones replace them.
  const cacheKey = `daily:${theme.id}`;
  useIsoLayoutEffect(() => {
    const cached = readCached<Partial<Record<Tab, LeaderboardEntry[]>>>(cacheKey);
    if (cached) setBoards((b) => ({ ...cached, ...b }));
  }, [cacheKey]);
  useEffect(() => {
    if (Object.keys(boards).length > 0) writeCached(cacheKey, boards);
  }, [boards, cacheKey]);

  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    let cancelled = false;

    void (async () => {
      const todayStart = easternDayStart(new Date());
      const day =
        tab === "today"
          ? { themeId: theme.id, from: todayStart, to: null }
          : {
              themeId: yesterday.theme.id,
              from: new Date(easternDayStart(new Date(todayStart.getTime() - 12 * 3600_000)).getTime()),
              to: todayStart,
            };

      const rows = await loadDailyBoard(client, day, PAID);
      if (cancelled) return;
      setBoards((b) => ({ ...b, [tab]: rows }));
    })();

    return () => {
      cancelled = true;
    };
  }, [dateLabel, theme.id, tab, yesterday]);

  const past = tab === "yesterday";
  const shownTheme = past ? yesterday.theme : theme;
  const myRank = user && ranked ? ranked.findIndex((e) => e.userId === user.id) + 1 : 0;
  const mine = myRank > 0 && ranked ? ranked[myRank - 1] : null;

  return (
    <section
      aria-labelledby="daily-h"
      className={`relative flex w-full min-w-0 flex-col gap-2.5 rounded-[18px] border border-emerald-900/60 bg-[#08140f] p-5 text-left md:grid md:grid-rows-subgrid ${
        expanded ? "md:row-span-6" : "md:row-span-3"
      }`}
    >
      <EventInfo title="the Daily Draft" color="#6ee7b7">
        <li>A new themed pool every day, the same for everyone. It resets at midnight Eastern.</li>
        <li>
          It&rsquo;s a Standard draft against the CPU: bid on players, fill your five, and a best-of-7 decides it.
        </li>
        {newRules ? (
          <>
            <li>Today&rsquo;s CPU is {DIFFICULTY_LABELS[dailyCpu(dateLabel)]}, the same for everyone.</li>
            <li>Play as many times as you like. Every game goes on the board, and your best one counts.</li>
            <li>The board ranks wins first, then the series margin (4-0 beats 4-3), then team power.</li>
          </>
        ) : (
          <>
            <li>Play as many times as you like. Only wins go on the board, and your best win counts.</li>
            <li>The board ranks wins by team power, chemistry included.</li>
          </>
        )}
        <li>The top five are paid the next day: {prizeLine(REWARDS)}.</li>
        <li>Free to play even if the pool is locked for you.</li>
      </EventInfo>
      {/* The countdown sits on the title's line, at every width. */}
      <div className="min-w-0 pr-7 md:self-start">
        <h2 id="daily-h" className="text-xs font-bold uppercase tracking-[0.14em] text-emerald-300">
          <Icon name={EVENT_ICONS.daily} className="mr-1 text-sm" /> Daily draft
          {past && <span className="text-emerald-300/60"> &middot; yesterday</span>}
        </h2>
        <div className="mt-1.5 flex items-center justify-between gap-3">
          <p className="min-w-0 flex items-center gap-2.5 text-[22px] font-extrabold text-white">
            <ThemeMark theme={shownTheme} className="text-[26px]" />
            <span className="min-w-0">{shownTheme.name}</span>
          </p>
          <span className="inline-flex shrink-0 items-center gap-1 text-xs text-neutral-400">
            {past ? (
              <>
                <Icon name="flag" /> Final
              </>
            ) : (
              <>
                <Icon name="schedule" /> {mounted ? timeLeft(resetsAt, now) : null}
              </>
            )}
          </span>
        </div>
      </div>
      {mine ? (
        <RankLine
          past={past}
          rank={myRank}
          rankClass="text-emerald-300"
          seriesResult={mine.seriesResult}
          won={mine.userWon}
          power={mine.avgRating}
        />
      ) : past && user && ranked ? (
        <p className="text-[15px] text-neutral-300">
          {boardNewRules ? "You didn\u2019t play yesterday\u2019s draft." : "You didn\u2019t win a draft yesterday."}
        </p>
      ) : past ? (
        <p className="text-[15px] text-neutral-300">{yesterday.theme.description}</p>
      ) : (
        <p className="text-[15px] text-neutral-300">
          {theme.description} &middot; {poolSize(theme.id)} players
        </p>
      )}
      <div className="mt-1 flex items-start gap-2">
        <Link href={`/draft?daily=${dateLabel}`} className={`${btnDaily} min-h-[46px] flex-1`}>
          {mine && !past ? "Try again" : "Play today’s draft"}
        </Link>
        {mine && (
          <ShareRankButton
            text={rankShareText({
              board: "daily",
              label: shownTheme.name,
              past,
              rank: myRank,
              seriesResult: mine.seriesResult,
              won: mine.userWon,
              power: mine.avgRating,
            })}
            url={siteLink(`/draft?daily=${dateLabel}`)}
          />
        )}
        <button onClick={toggle} aria-expanded={expanded} className={`${btnOutline} min-h-[46px]`}>
          Standings <Icon name={expanded ? "keyboard_arrow_up" : "keyboard_arrow_down"} />
        </button>
      </div>

      {expanded && (
        <>
          <div className="mt-3 flex flex-wrap gap-1 text-xs font-semibold md:self-end">
            {(["today", "yesterday"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`rounded-full px-3 py-1 transition ${
                  tab === t ? "bg-neutral-800 text-white" : "text-neutral-500 hover:text-neutral-300"
                }`}
              >
                {t === "today" ? "Today" : "Yesterday"}
              </button>
            ))}
          </div>
          {/* How the board is ranked (each row shows its place's coins). */}
          <p className="text-2xs text-neutral-500 md:self-end">
            {past ? "Ranked" : "Live standings · ranked"} by{" "}
            {boardNewRules ? "result, then power" : "power · wins only"}
          </p>
          {entries === null ? (
            <div className="flex flex-col gap-1.5 md:self-start">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-[54px] animate-pulse rounded-xl bg-neutral-900/70" />
              ))}
            </div>
          ) : entries.length === 0 ? (
            <p className="rounded-xl md:self-start border border-neutral-800 bg-neutral-900/40 px-4 py-5 text-center text-xs text-neutral-500">
              {tab === "today"
                ? newRules
                  ? "No games yet today. Be the first on the board."
                  : "No wins yet today. Be the first on the board."
                : boardNewRules
                  ? "Nobody played yesterday's draft."
                  : "Nobody won yesterday's draft."}
            </p>
          ) : (
            <ol className="flex flex-col gap-1.5 md:self-start">
              <li
                aria-hidden
                className="flex items-center gap-3 px-3 text-3xs font-bold uppercase tracking-wider text-neutral-600"
              >
                <span className="w-5 shrink-0 text-center">#</span>
                <span className="flex-1 pl-[38px]">GM</span>
                <span className="w-14 shrink-0 text-right">Result</span>
                <span className="w-14 shrink-0 text-right">Team</span>
              </li>
              {[
                ...entries.map((e, i) => ({ e, i })),
                ...(mine && myRank > PAID ? [{ e: mine, i: myRank - 1 }] : []),
              ].map(({ e, i }) => {
                const isMe = user?.id === e.userId;
                return (
                  <Fragment key={e.gameId}>
                    {i >= PAID && <li className="text-center text-xs text-neutral-700">&middot; &middot; &middot;</li>}
                    <li
                      onClick={(ev) => {
                        if ((ev.target as HTMLElement).closest("a")) return;
                        router.push(`/game/${e.gameId}`);
                      }}
                      className={`relative flex h-[54px] cursor-pointer items-center gap-3 overflow-hidden rounded-xl border px-3 transition ${
                        isMe
                          ? "border-brand-500/50 bg-brand-500/5 hover:border-brand-500/40"
                          : "border-neutral-800 bg-neutral-900/40 hover:border-brand-500/40"
                      }`}
                    >
                      <RowHeader style={e.avatarUrl} full={isMe} />
                      <span className="relative w-5 shrink-0 text-center font-mono text-xs font-bold text-neutral-500">
                        {i + 1}
                      </span>
                      <Avatar name={e.displayName} url={e.avatarUrl} size={26} className="relative" />
                      <Link
                        href={`/profile/${e.userId}`}
                        className="relative flex min-w-0 flex-1 cursor-pointer flex-col text-left underline-offset-2 transition hover:underline"
                      >
                        <span className="flex min-w-0 items-center gap-1.5">
                          <GmLabel
                            name={e.displayName}
                            style={e.avatarUrl}
                            className="text-sm font-semibold text-white"
                          />
                          {isMe && <span className="text-3xs font-bold uppercase text-brand-400">you</span>}
                        </span>
                        {e.gmTitle && (
                          <span className="truncate text-3xs font-bold uppercase tracking-wide text-neutral-500">
                            {e.gmTitle}
                          </span>
                        )}
                      </Link>
                      <span
                        className={`w-14 shrink-0 text-right font-mono text-xs font-bold ${
                          e.userWon ? "text-emerald-400" : "text-red-400"
                        }`}
                      >
                        {formatResult(e.seriesResult, e.userWon)}
                      </span>
                      <span className="flex w-14 shrink-0 flex-col items-end leading-tight">
                        <span className="font-mono text-sm font-bold text-brand-400">{e.avgRating.toFixed(1)}</span>
                        {i < PAID && <Coins amount={REWARDS[i]} className="text-3xs" />}
                      </span>
                    </li>
                  </Fragment>
                );
              })}
              {user && !mine && !past && (
                <UnrankedRow
                  name={displayName ?? "You"}
                  avatar={avatarUrl}
                  note={newRules ? "No game yet today" : "No win yet today"}
                  below={entries.length > 0}
                />
              )}
            </ol>
          )}
        </>
      )}
    </section>
  );
}
