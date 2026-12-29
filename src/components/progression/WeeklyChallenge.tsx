"use client";

import RankLine from "./RankLine";
import ShareRankButton from "./ShareRankButton";
import { rankShareText, siteLink } from "@/domain/progression/rankShare";
import { refreshOnReturn } from "@/hooks/pollWhileVisible";
import { PoolLabel } from "@/components/ui/TeamBadge";
import { EVENT_ICONS } from "@/components/home/eventSymbols";
import EventInfo, { prizeLine } from "@/components/home/EventInfo";
import { DIFFICULTY_LABELS } from "@/domain/cpu/cpu";
import { challengeCpu, challengeFreshRolls } from "@/domain/progression/boardLevels";
import Icon from "@/components/ui/Icon";
import { btnOutline, btnWeekly } from "@/components/ui";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import ChallengeStandings from "./ChallengeStandings";
import UnrankedRow from "./UnrankedRow";
import { useAuth } from "@/hooks/AuthContext";
import { useMounted } from "@/hooks/useMounted";
import { currentChallenge, previousChallenge, timeLeft } from "@/domain/progression/weeklyChallenge";
import { CHALLENGE_PRIZES } from "@/domain/progression/coins";
import Coins from "@/components/ui/Coins";
import { fetchChallengeStandings, type ChallengeStandingRow } from "@/data/gameRecords";
import { isSupabaseConfigured, supabase } from "@/data/supabase";
import { readCached, useIsoLayoutEffect, writeCached } from "@/hooks/useCachedState";
import { useHomeNow, useHomeSeed } from "@/components/home/HomeSeed";

type Tab = "this" | "last";

const REWARDS = CHALLENGE_PRIZES;

/**
 * The weekly challenge card on the home page: this week's game type, time
 * left, a play button (sign-in required), and live standings. "Last week"
 * shows the final standings of the week that just closed.
 */
export default function WeeklyChallenge({
  expanded: expandedProp,
  onToggle,
}: {
  /** When the home page lines this card up with the daily one, it owns the open state. */
  expanded?: boolean;
  onToggle?: () => void;
} = {}) {
  const { enabled, loading, user, signInWithGoogle, displayName, avatarUrl } = useAuth();
  const [tab, setTab] = useState<Tab>("this");
  // Each week's standings, kept so flipping tabs doesn't blank the card.
  // The home page arrives with this week's standings filled in (src/data/homeLoaders).
  const seed = useHomeSeed();
  const homeNow = useHomeNow();
  const [boards, setBoards] = useState<Partial<Record<Tab, ChallengeStandingRow[]>>>(() =>
    seed?.weekly && seed.weekly.week === currentChallenge(homeNow).week ? { this: seed.weekly.rows } : {},
  );
  const rows = boards[tab] ?? null;
  const [failed, setFailed] = useState(false);
  const [ownExpanded, setOwnExpanded] = useState(false);
  const expanded = expandedProp ?? ownExpanded;
  const toggle = onToggle ?? (() => setOwnExpanded((v) => !v));
  // Closing the standings brings the card back to this week.
  useEffect(() => {
    if (!expanded) setTab("this");
  }, [expanded]);
  // Starts at the home page's "now" (when it was built), so the first render matches it.
  const [now, setNow] = useState(homeNow);
  // The time left waits for the browser: the cached page may be from an earlier hour.
  const mounted = useMounted();

  const thisWeek = useMemo(() => currentChallenge(now), [now]);
  const lastWeek = useMemo(() => previousChallenge(now), [now]);
  const shownWeek = tab === "this" ? thisWeek : lastWeek;

  // Ticks the countdown, and rolls the card over to the new week on Sunday.
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  // Last visit's standings show at once; fresh ones replace them.
  const cacheKey = `weekly:${shownWeek.week}`;
  useIsoLayoutEffect(() => {
    const cached = readCached<Partial<Record<Tab, ChallengeStandingRow[]>>>(cacheKey);
    if (cached) setBoards((b) => ({ ...cached, ...b }));
  }, [cacheKey]);
  useEffect(() => {
    if (Object.keys(boards).length > 0) writeCached(cacheKey, boards);
  }, [boards, cacheKey]);

  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    let active = true;
    const load = () =>
      void fetchChallengeStandings(client, shownWeek.week).then((result) => {
        if (!active) return;
        if (result.ok) {
          setBoards((b) => ({ ...b, [tab]: result.rows }));
          setFailed(false);
        } else setFailed(true);
      });
    load();
    // A closed week can't change, so only this week's standings load again when you come back to the tab.
    const stopPolling = tab === "this" ? refreshOnReturn(load) : null;
    return () => {
      active = false;
      stopPolling?.();
    };
  }, [shownWeek.week, tab]);

  if (!enabled || !isSupabaseConfigured) return null;

  const past = tab === "last";
  const myRank = user && rows ? rows.findIndex((r) => r.user_id === user.id) + 1 : 0;
  const mine = myRank > 0 && rows ? rows[myRank - 1] : null;

  return (
    <section
      aria-labelledby="weekly-h"
      className={`relative flex w-full min-w-0 flex-col gap-2.5 rounded-[18px] border border-sky-900/60 bg-[#08121a] p-5 text-left md:grid md:grid-rows-subgrid ${
        expanded ? "md:row-span-6" : "md:row-span-3"
      }`}
    >
      <EventInfo title="the Weekly Challenge" color="#7dd3fc">
        {challengeFreshRolls(shownWeek.week) ? (
          <>
            <li>One pool everyone drafts all week, stars only (80+), against the same CPU level.</li>
            <li>This week&apos;s CPU is {DIFFICULTY_LABELS[challengeCpu(shownWeek.week)]}. Sign in to play.</li>
            <li>
              Try as often as you like: each try, the CPU bids and the series play out fresh. Your best try counts.
            </li>
          </>
        ) : (
          <>
            <li>One draft everyone plays all week: the same pool and the same CPU, stars only (80+).</li>
            <li>The CPU is a {DIFFICULTY_LABELS.superstar}, the toughest in Standard. Sign in to play.</li>
            <li>Try as often as you like. Your best try counts.</li>
          </>
        )}
        <li>The board ranks by series result, then team power, then fewest tries.</li>
        <li>A new challenge starts every Saturday at midnight Eastern.</li>
        <li>When the week ends, the top five are paid: {prizeLine(REWARDS)}.</li>
      </EventInfo>
      {/* The countdown sits on the title's line, at every width. */}
      <div className="min-w-0 pr-7 md:self-start">
        <h2 id="weekly-h" className="text-xs font-bold uppercase tracking-[0.14em] text-sky-300">
          <Icon name={EVENT_ICONS.weekly} className="mr-1 text-sm" /> Weekly challenge
          {past && <span className="text-sky-300/60"> &middot; last week</span>}
        </h2>
        <div className="mt-1.5 flex items-center justify-between gap-3">
          <p className="min-w-0 text-[22px] font-cardtitle font-extrabold text-white">
            <PoolLabel id={shownWeek.category} name={shownWeek.categoryName} />
          </p>
          <span className="inline-flex shrink-0 items-center gap-1 text-xs text-neutral-400">
            {past ? (
              <>
                <Icon name="flag" /> Final
              </>
            ) : (
              <>
                <Icon name="schedule" />{" "}
                <span className="font-num">{mounted ? timeLeft(thisWeek.endsAt, now) : null}</span>
              </>
            )}
          </span>
        </div>
      </div>
      {mine ? (
        <RankLine
          past={past}
          rank={myRank}
          rankClass="text-sky-300"
          seriesResult={mine.series_result}
          won={mine.user_won}
          power={Number(mine.team_rating)}
        />
      ) : past && user && rows ? (
        <p className="text-[15px] text-neutral-300">You didn&rsquo;t play last week&rsquo;s challenge.</p>
      ) : (
        <p className="text-[15px] text-neutral-300">
          Same draft for everyone &middot; stars only &middot; your best try counts &middot; 1st wins{" "}
          <Coins amount={REWARDS[0]} />
        </p>
      )}
      <div className="mt-1 flex items-start gap-2">
        {loading ? null : user ? (
          <Link href={`/draft?challenge=${thisWeek.week}`} className={`${btnWeekly} min-h-[46px] flex-1`}>
            {past ? "Play this week’s" : mine ? "Try again" : "Play"}
          </Link>
        ) : (
          <button onClick={() => void signInWithGoogle()} className={`${btnWeekly} min-h-[46px] flex-1`}>
            Sign in to play
          </button>
        )}
        {mine && (
          <ShareRankButton
            text={rankShareText({
              board: "weekly",
              label: shownWeek.categoryName,
              past,
              rank: myRank,
              seriesResult: mine.series_result,
              won: mine.user_won,
              power: Number(mine.team_rating),
            })}
            url={siteLink(`/draft?challenge=${thisWeek.week}`)}
          />
        )}
        <button onClick={toggle} aria-expanded={expanded} className={`${btnOutline} min-h-[46px]`}>
          Standings <Icon name={expanded ? "keyboard_arrow_up" : "keyboard_arrow_down"} />
        </button>
      </div>

      {expanded && (
        <>
          <div className="mt-3 flex flex-wrap gap-1 text-xs font-semibold md:self-end">
            {(["this", "last"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`rounded-full px-3 py-1 transition ${
                  tab === t ? "bg-neutral-800 text-white" : "text-neutral-500 hover:text-neutral-300"
                }`}
              >
                {t === "this" ? "This week" : "Last week"}
              </button>
            ))}
          </div>
          {/* How the board is ranked; the live board also says what it pays. */}
          <p className="text-2xs text-neutral-500 md:self-end">
            {past ? "Ranked" : "Live standings · ranked"} by series result, then power, then fewest tries
          </p>
          {failed ? (
            <p className="text-xs text-neutral-600 md:self-start">Standings are unavailable right now.</p>
          ) : rows === null ? (
            <div className="flex flex-col gap-1.5 md:self-start">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-[54px] animate-pulse rounded-xl bg-neutral-900/70" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <p className="rounded-xl border border-neutral-800 bg-neutral-900/40 px-4 py-5 text-center text-xs text-neutral-500 md:self-start">
              {tab === "this" ? "No entries yet. Be the first on the board." : "Nobody played last week's challenge."}
            </p>
          ) : (
            <div className="min-w-0 md:self-start">
              <ChallengeStandings rows={rows} meId={user?.id ?? null} limit={5} />
              {user && !mine && !past && (
                <ol className="mt-1.5 flex flex-col gap-1.5">
                  <UnrankedRow name={displayName ?? "You"} avatar={avatarUrl} note="No try yet this week" below />
                </ol>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
