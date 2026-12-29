"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { EVENT_ICONS } from "@/components/home/eventSymbols";
import EventInfo from "@/components/home/EventInfo";
import Icon from "@/components/ui/Icon";
import { btnOutline } from "@/components/ui";
import { useAuth } from "@/hooks/AuthContext";
import { useFranchiseTable } from "@/hooks/useFranchiseTable";
import { useMounted } from "@/hooks/useMounted";
import {
  BOARD_PLAYERS,
  DAILY_MONEY,
  FRANCHISE_PLAYOFF_TEAMS,
  LATE_MONEY,
  START_MONEY,
  franchiseMonth,
  monthEnd,
  monthName,
  previousMonth,
} from "@/domain/modes/franchise";
import { COINS } from "@/domain/progression/coins";
import { useMyFranchiseMonths } from "@/hooks/useFranchiseHistory";
import FranchiseMyTeam from "./FranchiseMyTeam";
import CenturyPower from "@/components/franchise/CenturyPower";
import { ordinal } from "@/domain/progression/ratingPay";
import { useHomeNow, useHomeSeed } from "./HomeSeed";

/**
 * Franchise of the Month on the home page, laid out like the cards beside it:
 * the month, where your team ranks, the way in, and your team: this month's
 * starting five and head coach so far, or last month's and where it finished.
 * The standings are on the board.
 */
export default function FranchiseCard({ expanded, onToggle }: { expanded: boolean; onToggle: () => void }) {
  const { user } = useAuth();
  const month = franchiseMonth(useHomeNow());
  const lastMonth = previousMonth(month);
  const [tab, setTab] = useState<"this" | "last">("this");
  // Closing the standings brings the card back to this month.
  useEffect(() => {
    if (!expanded) setTab("this");
  }, [expanded]);
  const seed = useHomeSeed();
  const table = useFranchiseTable(
    month,
    seed?.franchise && seed.franchise.month === month ? seed.franchise.table : undefined,
  );
  // The days left wait for the browser: the cached page may be from an earlier day.
  const mounted = useMounted();
  const daysLeft = Math.max(0, Math.ceil((monthEnd(month).getTime() - Date.now()) / 86_400_000));
  const standing = useMemo(() => {
    if (!table) return null;
    const i = user ? table.findIndex((t) => t.id === user.id) : -1;
    return {
      teams: table.length,
      rank: i >= 0 ? i + 1 : null,
      score: i >= 0 ? table[i].score : null,
      money: i >= 0 ? table[i].money : undefined,
    };
  }, [table, user]);
  const mine = useMyFranchiseMonths(user?.id ?? null, [month, lastMonth], expanded);
  const shownMonth = tab === "this" ? month : lastMonth;
  const teamShown = mine.status === "done" ? (mine.data?.teams.find((t) => t.month === shownMonth) ?? null) : undefined;
  const lastResult = mine.status === "done" ? (mine.data?.results.find((r) => r.month === lastMonth) ?? null) : null;

  return (
    <section
      aria-labelledby="franchise-h"
      className={`relative flex w-full min-w-0 flex-col gap-2.5 rounded-[18px] border border-orange-900/60 bg-[#170e08] p-5 text-left md:grid md:grid-rows-subgrid ${
        expanded ? "md:row-span-6" : "md:row-span-3"
      }`}
    >
      <EventInfo title="Franchise of the Month" color="#fdba74">
        <li>Build a 13-man team over the calendar month from one live board everyone shares.</li>
        <li>
          The board always has {BOARD_PLAYERS} players and a head coach. Each drops in price a few times at random, and
          leaves 2 to 3 days after it&rsquo;s listed, claimed or not. First to claim gets him, at the price right then.
        </li>
        <li>
          Money: ${START_MONEY} the day you join, then ${DAILY_MONEY} for each other day you open the board. Joining
          late adds ${LATE_MONEY} for every day already gone.
        </li>
        <li>
          Your team is scored like Full GM: the best 13 in their best spots, with the starters, Star and Co-Stars
          counting most. A claim that wouldn&rsquo;t make your team better is refused.
        </li>
        <li>Money you don&rsquo;t spend builds facilities, up to +5 to your power.</li>
        <li>
          Hire the coach for the 14th spot. His style lifts part of your lineup by up to +3.9; a new hire replaces the
          one you had.
        </li>
        <li>
          At the end of the month, the top {FRANCHISE_PLAYOFF_TEAMS} play a bracket of best-of-7s. The champion wins{" "}
          {COINS.FRANCHISE_CHAMPION.toLocaleString("en-US")} coins, the finalist{" "}
          {COINS.FRANCHISE_FINALIST.toLocaleString("en-US")}, semifinalists {COINS.FRANCHISE_SEMIFINAL},
          quarterfinalists {COINS.FRANCHISE_QUARTERFINAL}.
        </li>
      </EventInfo>
      {/* The countdown sits on the title's line, at every width. */}
      <div className="min-w-0 pr-7 md:self-start">
        <h2 id="franchise-h" className="text-xs font-bold uppercase tracking-[0.14em] text-orange-300">
          Franchise of the month
        </h2>
        <div className="mt-1.5 flex items-center justify-between gap-3">
          <p className="min-w-0 flex items-center gap-2 text-[22px] font-cardtitle font-extrabold text-white">
            <Icon name={EVENT_ICONS.franchise} className="text-orange-300" />
            {monthName(month)}
          </p>
          <span className="inline-flex shrink-0 items-center gap-1 text-xs text-neutral-400">
            <Icon name="schedule" />{" "}
            <span className="font-num">{mounted ? `${daysLeft} day${daysLeft === 1 ? "" : "s"} left` : null}</span>
          </span>
        </div>
      </div>
      <p className={`text-[15px] ${standing?.rank ? "text-neutral-200" : "text-neutral-300"}`}>
        {standing?.rank ? (
          // Like the other boards' cards (RankLine): "Ranked 1st · Power 102.0 · Money $45".
          <>
            Ranked <span className="font-num font-bold text-orange-300">{ordinal(standing.rank)}</span>
            {standing.score !== undefined && standing.score !== null && (
              <>
                <span className="text-neutral-500"> &middot; </span>
                Power <CenturyPower power={standing.score} className="font-num font-bold" plainClass="text-white" />
              </>
            )}
            {standing.money !== undefined && (
              <>
                <span className="text-neutral-500"> &middot; </span>
                Money <span className="font-money font-bold text-white">${standing.money}</span>
              </>
            )}
          </>
        ) : (
          "Build a 13-man team from one live board · prices drop at random · first to claim gets him"
        )}
      </p>
      <div className="mt-1 flex items-start gap-2">
        <Link
          href="/franchise"
          className="font-button inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-[14px] bg-orange-500 px-5 text-[15px] font-extrabold text-neutral-950 transition hover:bg-orange-400"
        >
          {standing?.rank ? "Open the board" : "See the board"}
        </Link>
        <button onClick={onToggle} aria-expanded={expanded} className={`${btnOutline} min-h-[46px]`}>
          Your team <Icon name={expanded ? "keyboard_arrow_up" : "keyboard_arrow_down"} />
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
                {monthName(t === "this" ? month : lastMonth)}
              </button>
            ))}
          </div>
          <p className="text-2xs text-neutral-500 md:self-end">
            {tab === "this" ? (
              "Your starting five and coach so far · standings and the bench are on the board"
            ) : lastResult ? (
              <>
                Finished <span className="font-semibold text-orange-300">{ordinal(lastResult.rank)}</span> · Power{" "}
                {lastResult.score.toFixed(1)} · your starting five and coach
              </>
            ) : (
              "Your starting five and coach"
            )}
          </p>
          {!user ? (
            <p className="rounded-xl border border-neutral-800 bg-neutral-900/40 px-4 py-5 text-center text-xs text-neutral-500 md:self-start">
              Sign in and claim a player off the board to start a team.
            </p>
          ) : mine.status === "failed" ? (
            <p className="text-xs text-neutral-600 md:self-start">Your team is unavailable right now.</p>
          ) : (
            <FranchiseMyTeam month={shownMonth} team={teamShown} current={tab === "this"} />
          )}
        </>
      )}
    </section>
  );
}
