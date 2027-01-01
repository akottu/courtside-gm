"use client";

import RankLine from "./RankLine";
import ShareRankButton from "./ShareRankButton";
import { rankShareText, resultFromSide, siteLink } from "@/domain/progression/rankShare";
import { ThemeMark } from "@/components/ui/TeamBadge";
import { EVENT_ICONS } from "@/components/home/eventSymbols";
import EventInfo, { prizeLine } from "@/components/home/EventInfo";
import Icon from "@/components/ui/Icon";
import ChallengeCard from "@/components/home/ChallengeCard";
import ChallengeHeading from "@/components/home/ChallengeHeading";
import { challengeButton, challengeSideButton } from "@/components/home/challengeTones";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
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
import StandingsBoard, { type BoardColumn } from "./StandingsBoard";
import StandingsRow from "./StandingsRow";
import { useMounted } from "@/hooks/useMounted";
import { timeLeft } from "@/domain/progression/weeklyChallenge";

type LeaderboardEntry = DailyEntry;

const REWARDS = DAILY_PRIZES;
const PAID = REWARDS.length;
const COLUMNS: BoardColumn[] = [{ label: "Result" }, { label: "Team" }];

type Tab = "today" | "yesterday";

/** Midnight Eastern at the start of the day `now` falls in. */
function easternDayStart(now: Date): Date {
  const inEastern = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" }));
  const diffMs = now.getTime() - inEastern.getTime();
  inEastern.setHours(0, 0, 0, 0);
  return new Date(inEastern.getTime() + diffMs);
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
    <ChallengeCard tone="daily" labelledBy="daily-h" expanded={expanded}>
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
      <ChallengeHeading
        tone="daily"
        id="daily-h"
        icon={EVENT_ICONS.daily}
        label="Daily draft"
        note={past ? "yesterday" : null}
        title={
          <>
            <ThemeMark theme={shownTheme} className="text-[26px]" />
            <span className="min-w-0">{shownTheme.name}</span>
          </>
        }
        clock={{ final: past, text: mounted ? timeLeft(resetsAt, now) : null }}
      />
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
        <Link href={`/draft?daily=${dateLabel}`} className={challengeButton("daily")}>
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
        <button onClick={toggle} aria-expanded={expanded} className={challengeSideButton}>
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
          <div className="min-w-0 md:self-start">
            <StandingsBoard
              columns={COLUMNS}
              rows={ranked ? ranked.length : null}
              myIndex={myRank - 1}
              limit={PAID}
              emptyNote={
                tab === "today"
                  ? newRules
                    ? "No games yet today. Be the first on the board."
                    : "No wins yet today. Be the first on the board."
                  : boardNewRules
                    ? "Nobody played yesterday's draft."
                    : "Nobody won yesterday's draft."
              }
              renderRow={(i) => {
                const e = ranked![i];
                return (
                  <StandingsRow
                    key={e.gameId}
                    rank={i + 1}
                    userId={e.userId}
                    name={e.displayName}
                    avatar={e.avatarUrl}
                    nickname={e.gmTitle}
                    isMe={user?.id === e.userId}
                    onOpen={() => router.push(`/game/${e.gameId}`)}
                  >
                    <span
                      className={`w-14 shrink-0 text-right font-num text-xs font-bold ${
                        e.userWon ? "text-emerald-400" : "text-red-400"
                      }`}
                    >
                      {resultFromSide(e.seriesResult, e.userWon)}
                    </span>
                    <span className="flex w-14 shrink-0 flex-col items-end leading-tight">
                      <span className="font-power text-sm font-bold text-brand-400">{e.avgRating.toFixed(1)}</span>
                      {i < PAID && <Coins amount={REWARDS[i]} className="text-3xs" />}
                    </span>
                  </StandingsRow>
                );
              }}
              after={
                ranked && user && !mine && !past ? (
                  <UnrankedRow
                    name={displayName ?? "You"}
                    avatar={avatarUrl}
                    note={newRules ? "No game yet today" : "No win yet today"}
                    below
                  />
                ) : undefined
              }
            />
          </div>
        </>
      )}
    </ChallengeCard>
  );
}
