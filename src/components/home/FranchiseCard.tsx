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
  BOARD_SIZE,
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
import { FranchiseLastMonth, FranchiseRankings } from "./FranchiseStandings";
import { useHomeNow, useHomeSeed } from "./HomeSeed";
import UnrankedRow from "@/components/progression/UnrankedRow";

/**
 * Franchise of the Month on the home page, laid out like the cards beside it:
 * the month, where your team ranks, the way in, and the standings: this
 * month's power rankings (with each team's money left; the top 8 make the
 * playoffs) and last month's final standings.
 */
export default function FranchiseCard({ expanded, onToggle }: { expanded: boolean; onToggle: () => void }) {
  const { user, displayName, avatarUrl } = useAuth();
  const month = franchiseMonth(useHomeNow());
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

  return (
    <section
      aria-labelledby="franchise-h"
      className={`relative flex w-full min-w-0 flex-col gap-2.5 rounded-[18px] border border-fuchsia-900/60 bg-[#140b16] p-5 text-left md:grid md:grid-rows-subgrid ${
        expanded ? "md:row-span-6" : "md:row-span-3"
      }`}
    >
      <EventInfo title="Franchise of the Month" color="#f0abfc">
        <li>Build a 13-man team over the calendar month from one live board everyone shares.</li>
        <li>
          The board always has {BOARD_SIZE} players. Each drops in price a few times at random, and leaves 2 to 3 days
          after it&rsquo;s listed, claimed or not. First to claim gets him, at the price right then.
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
          Sometimes a head coach is on the board: hire him for the 14th spot. His style lifts part of your lineup by up
          to +3.9.
        </li>
        <li>
          At the end of the month, the top {FRANCHISE_PLAYOFF_TEAMS} play a bracket of best-of-7s. The champion wins{" "}
          {COINS.FRANCHISE_CHAMPION.toLocaleString("en-US")} coins, the finalist{" "}
          {COINS.FRANCHISE_FINALIST.toLocaleString("en-US")}, semifinalists {COINS.FRANCHISE_SEMIFINAL},
          quarterfinalists {COINS.FRANCHISE_QUARTERFINAL}.
        </li>
      </EventInfo>
      <div className="flex flex-wrap-reverse items-start justify-between gap-x-3 gap-y-1 pr-7 md:self-start">
        <div className="min-w-0">
          <h2 id="franchise-h" className="text-xs font-bold uppercase tracking-[0.14em] text-fuchsia-300">
            Franchise of the month
          </h2>
          <p className="mt-1.5 flex items-center gap-2 text-[22px] font-extrabold text-white">
            <Icon name={EVENT_ICONS.franchise} className="text-fuchsia-300" />
            {monthName(month)}
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 text-xs text-neutral-400">
          <Icon name="schedule" /> {mounted ? `${daysLeft} day${daysLeft === 1 ? "" : "s"} left` : null}
        </span>
      </div>
      <p className="text-[15px] text-neutral-300">
        {standing?.rank ? (
          <>
            You&rsquo;re <span className="font-bold text-fuchsia-300">#{standing.rank}</span> of {standing.teams}{" "}
            &middot; power {standing.score?.toFixed(1)}
            {standing.money !== undefined && <> &middot; ${standing.money} left</>}
          </>
        ) : (
          "Build a 13-man team from one live board · prices drop at random · first to claim gets him"
        )}
      </p>
      <div className="mt-1 flex items-start gap-2">
        <Link
          href="/franchise"
          className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-[14px] bg-fuchsia-500 px-5 text-[15px] font-extrabold text-neutral-950 transition hover:bg-fuchsia-400"
        >
          {standing?.rank ? "Open the board" : "See the board"}
        </Link>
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
                {t === "this" ? "This month" : monthName(previousMonth(month))}
              </button>
            ))}
          </div>
          <p className="text-2xs text-neutral-500 md:self-end">
            {tab === "this"
              ? `Power rankings · power with facilities · money left · the top ${FRANCHISE_PLAYOFF_TEAMS} make the playoffs`
              : "Final standings · what the playoffs paid"}
          </p>
          {tab === "last" ? (
            <div className="min-w-0 md:self-start">
              <FranchiseLastMonth month={previousMonth(month)} meId={user?.id ?? null} />
            </div>
          ) : table === null ? (
            <div className="flex flex-col gap-1.5 md:self-start">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-[54px] animate-pulse rounded-xl bg-neutral-900/70" />
              ))}
            </div>
          ) : table.length === 0 ? (
            <p className="rounded-xl border border-neutral-800 bg-neutral-900/40 px-4 py-5 text-center text-xs text-neutral-500 md:self-start">
              No teams yet this month. Be the first on the board.
            </p>
          ) : (
            <div className="min-w-0 md:self-start">
              <FranchiseRankings table={table} meId={user?.id ?? null} />
              {user && !standing?.rank && (
                <ol className="mt-1.5 flex flex-col gap-1.5">
                  <UnrankedRow name={displayName ?? "You"} avatar={avatarUrl} note="No team yet this month" below />
                </ol>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
