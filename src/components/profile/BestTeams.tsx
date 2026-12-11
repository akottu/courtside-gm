import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { FRANCHISE_PINK } from "@/components/franchise/franchiseColors";
import { modeInfo } from "@/components/home/modeInfo";
import Icon from "@/components/ui/Icon";
import type { IconName } from "@/components/ui/iconPaths";
import type { GameRecord } from "@/domain/gameRecord";
import { franchiseMonth } from "@/domain/modes/franchise";
import { splitTier } from "@/domain/progression/cosmeticTiers";
import { COURTS } from "@/domain/progression/premiumCosmetics";
import {
  bestFranchiseMonth,
  bestLineups,
  lineupSeats,
  modeIdOf,
  resultLine,
  type BestLineup,
} from "@/domain/progression/bestLineups";
import { useFranchiseHistory } from "@/hooks/useFranchiseHistory";
import FranchiseBestSlide from "./FranchiseBestSlide";
import LineupCourt from "./LineupCourt";
import LineupHeader from "./LineupHeader";

const FRANCHISE = "franchise";
/** How far a swipe has to go to change teams (px). */
const SWIPE = 50;
/** The chips before Franchise: Standard, then the daily and weekly ones. */
const LEADING = new Set(["standard", "daily", "weekly", "mode-week"]);
/** Mode of the Week's red, as on its home card (text-red-300). */
const MODE_WEEK_COLOR = "#fca5a5";

/**
 * A chip's icon and color: each mode's own (modeInfo, as on Play and New game);
 * the Daily Draft and Weekly Challenge their calendars; the Mode of the Week
 * that week's mode in red; Franchise its castle in pink.
 */
function iconOf(key: string, lineup: BestLineup | undefined): { icon: IconName; color: string } {
  const standard = modeInfo("standard").color;
  if (key === FRANCHISE) return { icon: "castle", color: FRANCHISE_PINK };
  if (key === "daily") return { icon: "calendar_today", color: standard };
  if (key === "weekly") return { icon: "date_range", color: standard };
  if (key === "mode-week")
    return { icon: modeInfo(lineup ? modeIdOf(lineup.game) : null).icon, color: MODE_WEEK_COLOR };
  const m = modeInfo(key);
  return { icon: m.icon, color: m.color };
}

/** A best team's slide: its header, and the lineup on the court. */
function GameSlide({ court, initials, lineup }: { court: string | undefined; initials: string; lineup: BestLineup }) {
  const g = lineup.game;
  const seats = useMemo(() => lineupSeats(g), [g]);
  return (
    <div className="flex flex-col gap-3">
      <LineupHeader
        {...iconOf(lineup.key, lineup)}
        label={lineup.label}
        sub={lineup.sub}
        rating={Number(g.user_avg_rating)}
        result={{ text: resultLine(g), won: g.user_won }}
        link={
          <Link href={`/game/${g.id}`} className="text-xs font-semibold text-brand-400 hover:text-brand-300">
            {modeIdOf(g) === "blacktop" ? "View game" : "View series"} <Icon name="arrow_forward" />
          </Link>
        }
      />
      <LineupCourt court={court} initials={initials} seats={seats} />
    </div>
  );
}

/**
 * A GM's best teams on their profile, on their court: the best lineup they've
 * drafted in Standard, the Daily Draft, Weekly Challenge, Mode of the Week and
 * Franchise of the Month, and in each other mode they've played. A chip for each;
 * swipe the court (or use the arrows) to go through them.
 */
export default function BestTeams({
  court,
  initials,
  games,
  userId,
}: {
  court: string | undefined;
  initials: string;
  games: GameRecord[];
  userId: string;
}) {
  const lineups = useMemo(() => bestLineups(games), [games]);
  const history = useFranchiseHistory(userId);
  const franchise =
    history.status === "done" && history.data
      ? bestFranchiseMonth(history.data.teams, history.data.results, franchiseMonth())
      : null;
  const tabs = useMemo(() => {
    const all = lineups.map(({ key, label }) => ({
      key,
      label,
      ...iconOf(
        key,
        lineups.find((l) => l.key === key),
      ),
    }));
    if (franchise) {
      const at = all.findIndex((t) => !LEADING.has(t.key));
      all.splice(at < 0 ? all.length : at, 0, { key: FRANCHISE, label: "Franchise", ...iconOf(FRANCHISE, undefined) });
    }
    return all;
  }, [lineups, franchise]);
  const [key, setKey] = useState<string | null>(null);
  const index = Math.max(
    0,
    tabs.findIndex((t) => t.key === key),
  );
  const current = tabs[index];
  const chips = useRef<HTMLDivElement>(null);
  useEffect(() => {
    chips.current
      ?.querySelector<HTMLElement>(`[data-key="${current?.key}"]`)
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [current?.key]);
  const touchX = useRef<number | null>(null);
  if (!current) return null;
  const go = (step: number) => setKey(tabs[(index + step + tabs.length) % tabs.length].key);
  const id = splitTier(court).id;
  const label = id ? COURTS[id]?.label : undefined;
  const lineup = lineups.find((l) => l.key === current.key);

  return (
    <section aria-labelledby="best-teams-h" className="flex flex-col gap-3">
      <h2 id="best-teams-h" className="text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">
        Best teams {label && <span className="normal-case tracking-normal text-neutral-500">· {label}</span>}
      </h2>
      <div className="flex items-center gap-2">
        {tabs.length > 1 && (
          <button
            type="button"
            onClick={() => go(-1)}
            aria-label="Previous team"
            className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-full border border-neutral-800 text-neutral-300 hover:border-neutral-600 md:flex"
          >
            <Icon name="chevron_left" />
          </button>
        )}
        <div
          ref={chips}
          role="tablist"
          aria-label="Best teams"
          className="-mx-1 flex flex-1 gap-2 overflow-x-auto px-1 pb-1"
        >
          {tabs.map((t) => (
            <button
              key={t.key}
              data-key={t.key}
              role="tab"
              aria-selected={t.key === current.key}
              onClick={() => setKey(t.key)}
              className={`min-h-9 shrink-0 rounded-full border px-3.5 text-sm font-semibold transition ${
                t.key === current.key
                  ? "border-brand-500 bg-brand-selected text-brand-400"
                  : "border-neutral-800 text-neutral-300 hover:border-neutral-600"
              }`}
            >
              <Icon name={t.icon} style={{ color: t.color }} /> {t.label}
            </button>
          ))}
        </div>
        {tabs.length > 1 && (
          <button
            type="button"
            onClick={() => go(1)}
            aria-label="Next team"
            className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-full border border-neutral-800 text-neutral-300 hover:border-neutral-600 md:flex"
          >
            <Icon name="chevron_right" />
          </button>
        )}
      </div>
      <div
        role="tabpanel"
        onTouchStart={(e) => {
          touchX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          const start = touchX.current;
          touchX.current = null;
          const end = e.changedTouches[0]?.clientX;
          if (start === null || end === undefined || Math.abs(end - start) < SWIPE) return;
          go(end < start ? 1 : -1);
        }}
      >
        {current.key === FRANCHISE && franchise ? (
          <FranchiseBestSlide court={court} initials={initials} team={franchise.team} result={franchise.result} />
        ) : lineup ? (
          <GameSlide key={lineup.key} court={court} initials={initials} lineup={lineup} />
        ) : null}
      </div>
    </section>
  );
}
