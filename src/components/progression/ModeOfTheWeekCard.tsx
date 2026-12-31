"use client";

import RankLine from "./RankLine";
import ShareRankButton from "./ShareRankButton";
import { rankShareText, siteLink } from "@/domain/progression/rankShare";
import { useEffect, useState } from "react";
import Link from "next/link";
import Coins from "@/components/ui/Coins";
import { EVENT_ICONS } from "@/components/home/eventSymbols";
import EventInfo, { prizeLine } from "@/components/home/EventInfo";
import Icon, { EmojiIcon } from "@/components/ui/Icon";
import ChallengeCard from "@/components/home/ChallengeCard";
import ChallengeHeading from "@/components/home/ChallengeHeading";
import { challengeButton, challengeSideButton } from "@/components/home/challengeTones";
import { useAuth } from "@/hooks/AuthContext";
import { useMounted } from "@/hooks/useMounted";
import { useModeWeekCard } from "@/hooks/useModeOfTheWeek";
import { useHomeNow } from "@/components/home/HomeSeed";
import { DIFFICULTY_LABELS } from "@/domain/cpu/cpu";
import { MODE_CATALOG } from "@/domain/modes/catalog";
import { DAILY_PRIZES } from "@/domain/progression/coins";
import { MODE_WEEK_TRIES_PER_DAY, dayEndsAt, paysDaily } from "@/domain/progression/modeOfTheWeek";
import { timeLeft } from "@/domain/progression/weeklyChallenge";
import ModeWeekStandings from "./ModeWeekStandings";
import UnrankedRow from "./UnrankedRow";

/**
 * The Weekly Mode on the home page: this week's mode (the same all week), the
 * time left in today's board, your rank and prize, a Play button (every try
 * counts and your best one today is on the board), and the standings of today
 * (live) and yesterday (final). The CPU level and the daily pool are in the
 * info sheet and the draft.
 */
export default function ModeOfTheWeekCard({ expanded, onToggle }: { expanded: boolean; onToggle: () => void }) {
  const { enabled, loading, user, signInWithGoogle, displayName, avatarUrl } = useAuth();
  const [tab, setTab] = useState<"today" | "yesterday">("today");
  const { now, today, shown, rows, failed } = useModeWeekCard(tab, useHomeNow());
  // The time left waits for the browser: the cached page may be from an earlier hour.
  const mounted = useMounted();
  // Closing the standings brings the card back to today.
  useEffect(() => {
    if (!expanded) setTab("today");
  }, [expanded]);
  const past = tab === "yesterday";
  const mode = MODE_CATALOG.find((m) => m.id === shown.mode);
  const myRank = user && rows ? rows.findIndex((r) => r.user_id === user.id) + 1 : 0;
  const me = myRank > 0 && rows ? rows[myRank - 1] : null;
  const href = `${MODE_CATALOG.find((m) => m.id === today.mode)?.href ?? "/"}?week=${today.id}`;
  // A day before the switch was paid with its week, not on its own.
  const prizes = paysDaily(shown.id) ? DAILY_PRIZES : [];
  // Ranked tries need accounts, like the Weekly Challenge.
  if (!enabled) return null;

  return (
    <ChallengeCard tone="mode" labelledBy="mode-week-h" expanded={expanded}>
      <EventInfo title="the Weekly Mode" color="#f9a8d4">
        <li>
          One mode all week, Thursday to Wednesday, against a {DIFFICULTY_LABELS[today.cpu]} CPU, the same for everyone.
        </li>
        <li>Each day uses that day&rsquo;s Daily Draft pool, and every try draws its own players.</li>
        <li>
          Play as many times as you like (up to {MODE_WEEK_TRIES_PER_DAY} a day). Your best game each day is the one on
          the board.
        </li>
        <li>The board ranks it by result, then margin, then team power.</li>
        <li>Free to play even if the mode or the pool is locked for you.</li>
        <li>Each day&rsquo;s top five are paid the next morning: {prizeLine(DAILY_PRIZES)}.</li>
      </EventInfo>
      <ChallengeHeading
        tone="mode"
        id="mode-week-h"
        icon={EVENT_ICONS.modeWeek}
        label="Weekly mode"
        note={past ? "yesterday" : null}
        title={
          <>
            {mode && <EmojiIcon emoji={mode.emoji} style={{ color: mode.color }} />}
            {mode?.name ?? shown.mode}
          </>
        }
        clock={{ final: past, text: mounted ? timeLeft(dayEndsAt(today.day), now) : null }}
      />
      {me ? (
        <RankLine
          past={past}
          rank={myRank}
          rankClass="text-pink-300"
          seriesResult={me.series_result}
          won={me.user_won}
          power={me.team_rating}
        />
      ) : (
        <p className="text-[15px] text-neutral-300">
          Today&rsquo;s Daily Draft pool &middot; play as often as you like, your best game counts &middot; 1st wins{" "}
          <Coins amount={DAILY_PRIZES[0]} /> every day
        </p>
      )}
      <div className="mt-1 flex items-start gap-2">
        {loading ? null : user ? (
          <Link href={href} className={challengeButton("mode")}>
            {past ? "Play today’s" : me ? "Try again" : "Play today’s"}
          </Link>
        ) : (
          <button onClick={() => void signInWithGoogle()} className={challengeButton("mode")}>
            Sign in to play
          </button>
        )}
        {me && (
          <ShareRankButton
            text={rankShareText({
              board: "modeWeek",
              label: mode?.name ?? shown.mode,
              past,
              rank: myRank,
              seriesResult: me.series_result,
              won: me.user_won,
              power: me.team_rating,
            })}
            url={siteLink(href)}
          />
        )}
        <button onClick={onToggle} aria-expanded={expanded} className={challengeSideButton}>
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
          <p className="text-2xs text-neutral-500 md:self-end">
            {past ? "Final · ranked" : "Live standings · ranked"} by each GM&rsquo;s best game of the day: result, then
            margin, then team power
          </p>
          {failed ? (
            <p className="text-xs text-neutral-600 md:self-start">Standings are unavailable right now.</p>
          ) : rows === null ? (
            <div className="flex flex-col gap-1.5 md:self-start">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-[50px] animate-pulse rounded-xl bg-neutral-900/70" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <p className="rounded-xl border border-neutral-800 bg-neutral-900/40 px-4 py-5 text-center text-xs text-neutral-500 md:self-start">
              {past ? "Nobody played yesterday." : "No tries yet today. Be the first on the board."}
            </p>
          ) : (
            <div className="min-w-0 md:self-start">
              <ModeWeekStandings rows={rows} meId={user?.id ?? null} prizes={prizes} />
              {user && !me && !past && (
                <ol className="mt-1.5 flex flex-col gap-1.5">
                  <UnrankedRow name={displayName ?? "You"} avatar={avatarUrl} note="No finished game yet today" below />
                </ol>
              )}
            </div>
          )}
        </>
      )}
    </ChallengeCard>
  );
}
