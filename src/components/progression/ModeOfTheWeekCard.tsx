"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Coins from "@/components/ui/Coins";
import { EVENT_ICONS } from "@/components/home/eventSymbols";
import EventInfo, { prizeLine } from "@/components/home/EventInfo";
import Icon, { EmojiIcon } from "@/components/ui/Icon";
import { PoolLabel } from "@/components/ui/TeamBadge";
import { btnOutline } from "@/components/ui";
import { useAuth } from "@/hooks/AuthContext";
import { useMounted } from "@/hooks/useMounted";
import { useModeWeekCard } from "@/hooks/useModeOfTheWeek";
import { useHomeNow } from "@/components/home/HomeSeed";
import { CPU_TIER_COLORS, DIFFICULTY_LABELS } from "@/domain/cpu/cpu";
import { MODE_CATALOG } from "@/domain/modes/catalog";
import { MODE_WEEK_PRIZES } from "@/domain/progression/coins";
import { timeLeft } from "@/domain/progression/weeklyChallenge";
import ModeWeekStandings, { weekResult } from "./ModeWeekStandings";
import UnrankedRow from "./UnrankedRow";

const ordinal = (n: number) => {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};

const btnMode =
  "inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-[14px] bg-red-400 px-5 text-[15px] font-extrabold text-red-950 transition hover:bg-red-300 active:scale-[0.98]";

/**
 * Mode of the Week on the home page: this week's mode and CPU level, today's
 * pool (the Daily Draft's), time left, a Play button (today's first try is
 * ranked; later ones are practice), and the standings of each player's best
 * day, this week's live and last week's final.
 */
export default function ModeOfTheWeekCard({ expanded, onToggle }: { expanded: boolean; onToggle: () => void }) {
  const { enabled, loading, user, signInWithGoogle, displayName, avatarUrl } = useAuth();
  const [tab, setTab] = useState<"this" | "last">("this");
  const { now, week, today, shown, rows, failed, mine } = useModeWeekCard(tab, useHomeNow());
  // The time left waits for the browser: the cached page may be from an earlier hour.
  const mounted = useMounted();
  // Closing the standings brings the card back to this week.
  useEffect(() => {
    if (!expanded) setTab("this");
  }, [expanded]);
  const past = tab === "last";
  const mode = MODE_CATALOG.find((m) => m.id === shown.mode);
  const myRank = user && rows ? rows.findIndex((r) => r.user_id === user.id) + 1 : 0;
  const me = myRank > 0 && rows ? rows[myRank - 1] : null;
  const href = `${MODE_CATALOG.find((m) => m.id === week.mode)?.href ?? "/"}?week=${today.id}`;
  // Ranked tries need accounts, like the Weekly Challenge.
  if (!enabled) return null;

  return (
    <section
      aria-labelledby="mode-week-h"
      className={`relative flex w-full min-w-0 flex-col gap-2.5 rounded-[18px] border border-red-900/60 bg-[#170c0b] p-5 text-left md:grid md:grid-rows-subgrid ${
        expanded ? "md:row-span-6" : "md:row-span-3"
      }`}
    >
      <EventInfo title="the Mode of the Week" color="#fca5a5">
        <li>One mode all week, Thursday to Wednesday, against a set CPU level, the same for everyone.</li>
        <li>Each day uses that day&rsquo;s Daily Draft pool.</li>
        <li>Your first game each day is your ranked try. Any more that day are practice.</li>
        <li>Your best day counts. The board ranks it by result, then margin, then team power.</li>
        <li>Free to play even if the mode or the pool is locked for you.</li>
        <li>When the week ends, the top five are paid: {prizeLine(MODE_WEEK_PRIZES)}.</li>
      </EventInfo>
      <div className="flex flex-wrap-reverse items-start justify-between gap-x-3 gap-y-1 pr-7 md:self-start">
        <div className="min-w-0">
          <h2 id="mode-week-h" className="text-xs font-bold uppercase tracking-[0.14em] text-red-300">
            <Icon name={EVENT_ICONS.modeWeek} className="mr-1 text-sm" /> Mode of the week
            {past && <span className="text-red-300/60"> &middot; last week</span>}
          </h2>
          <p className="mt-1.5 flex items-center gap-2 text-[22px] font-extrabold text-white">
            {mode && <EmojiIcon emoji={mode.emoji} style={{ color: mode.color }} />}
            {mode?.name ?? shown.mode}
          </p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-sm text-neutral-300">
            {past ? <span>A new pool each day</span> : <PoolLabel id={today.pool} />}
            <span>
              &middot; vs a{" "}
              <span className="font-semibold" style={{ color: CPU_TIER_COLORS[shown.cpu] }}>
                {DIFFICULTY_LABELS[shown.cpu]}
              </span>{" "}
              CPU
            </span>
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 text-xs text-neutral-400">
          {past ? (
            <>
              <Icon name="flag" /> Final
            </>
          ) : (
            <>
              <Icon name="schedule" /> {mounted ? timeLeft(week.endsAt, now) : null}
            </>
          )}
        </span>
      </div>
      {me ? (
        <p className="text-[15px] text-neutral-200">
          {past ? "You finished" : "You’re"} <span className="font-bold text-red-300">{ordinal(myRank)}</span> &middot;
          best day {weekResult(me)}, team {me.team_rating.toFixed(1)}
          {myRank <= MODE_WEEK_PRIZES.length && (
            <span className="ml-1.5">
              &middot; {past ? "won" : "on track for"} <Coins amount={MODE_WEEK_PRIZES[myRank - 1]} />
            </span>
          )}
        </p>
      ) : !past && mine === "started" ? (
        <p className="text-[15px] text-neutral-300">
          You started today&rsquo;s ranked try but didn&rsquo;t finish it. Replays are practice until tomorrow.
        </p>
      ) : (
        <p className="text-[15px] text-neutral-300">
          Today&rsquo;s Daily Draft pool &middot; one ranked try a day, best day counts &middot; free even if locked
          &middot; 1st wins <Coins amount={MODE_WEEK_PRIZES[0]} />
        </p>
      )}
      <div className="mt-1 flex items-start gap-2">
        {loading ? null : user ? (
          <Link href={href} className={btnMode}>
            {past ? "Play this week’s" : mine === "none" || mine === null ? "Play today’s" : "Practice"}
          </Link>
        ) : (
          <button onClick={() => void signInWithGoogle()} className={btnMode}>
            Sign in to play
          </button>
        )}
        <button onClick={onToggle} aria-expanded={expanded} className={`${btnOutline} min-h-[46px]`}>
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
          <p className="text-2xs text-neutral-500 md:self-end">
            {past ? "Ranked" : "Live standings · ranked"} by each GM&rsquo;s best day: result, then margin, then team
            rating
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
              {past ? "Nobody played last week's mode." : "No tries yet. Be the first on the board."}
            </p>
          ) : (
            <div className="min-w-0 md:self-start">
              <ModeWeekStandings rows={rows} meId={user?.id ?? null} />
              {user && !me && !past && (
                <ol className="mt-1.5 flex flex-col gap-1.5">
                  <UnrankedRow
                    name={displayName ?? "You"}
                    avatar={avatarUrl}
                    note="No finished try yet this week"
                    below
                  />
                </ol>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
